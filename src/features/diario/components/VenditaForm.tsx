"use client";

import { useState } from "react";
import { euro, leggiImporto } from "@/features/cassa/model";
import { valida, type Opzioni, type Riga, type Valori } from "../model";
import { Chip } from "@/components/ui/Chip";

type Metodo = "CONTANTI" | "POS" | "DIVISO" | "SATISPAY" | "BONIFICO" | "NESSUNO";
export type Bozza = {
  id: string; categoria: string;
  data: string; operatore: string; importo: string; metodo: Metodo; contanti: string; esito: "" | "OK" | "KO";
  cliente: string; cellulare: string; promo: string; proposta: string; tag: string; note: string;
};

const scrivi = (n: number) => String(n).replace(".", ",");

export const bozzaNuova = (data: string, operatore: string): Bozza => ({
  id: crypto.randomUUID(), categoria: "RICARICA",
  data, operatore, importo: "", metodo: "CONTANTI", contanti: "", esito: "",
  cliente: "", cellulare: "", promo: "", proposta: "", tag: "", note: "",
});

export const bozzaDa = (r: Riga): Bozza => ({
  id: crypto.randomUUID(), categoria: r.categoria,
  data: r.data, operatore: r.operatore, importo: scrivi(r.importo),
  metodo: r.altro_metodo && !r.contanti && !r.pos ? r.altro_metodo : r.contanti === r.importo ? "CONTANTI" : r.pos === r.importo ? "POS" : r.contanti || r.pos ? "DIVISO" : "NESSUNO",
  contanti: r.contanti ? scrivi(r.contanti) : "", esito: r.esito ?? "",
  cliente: r.cliente ?? "", cellulare: r.cellulare ?? "", promo: r.promo_attiva ?? "", proposta: r.proposta_comm ?? "",
  tag: r.tag_id === null ? "" : String(r.tag_id), note: r.note ?? "",
});

function daBozza(b: Bozza): Valori {
  const importo = leggiImporto(b.importo) ?? 0;
  const parte = leggiImporto(b.contanti) ?? 0;
  const contanti = b.metodo === "CONTANTI" ? importo : b.metodo === "DIVISO" ? parte : 0;
  const pos = b.metodo === "POS" ? importo : b.metodo === "DIVISO" ? Math.max(0, Math.round((importo - parte) * 100) / 100) : 0;
  return {
    data: b.data, operatore: b.operatore, tipo: "VENDITA", importo, contanti, pos, cliente: b.cliente, cellulare: b.cellulare,
    promo_attiva: b.promo, proposta_comm: b.proposta, esito: b.esito || null,
    categoria: b.categoria, altro_metodo: b.metodo === "SATISPAY" || b.metodo === "BONIFICO" ? b.metodo : null, tag_id: b.tag ? Number(b.tag) : null, note: b.note,
  };
}

export function VenditaForm({ iniziale, opzioni, testoSalva, salva }: {
  iniziale: Bozza; opzioni: Opzioni; testoSalva: string; salva: (v: Valori, b: Bozza) => void;
}) {
  const [b, setB] = useState(iniziale);
  const [errore, setErrore] = useState<string | null>(null);
  const imposta = <K extends keyof Bozza>(k: K, v: Bozza[K]) => { setErrore(null); setB((x) => ({ ...x, [k]: v })); };
  const v = daBozza(b);

  // un valore non più in elenco resta selezionabile quando si modifica una riga vecchia
  const con = (voci: string[], attuale: string) => (attuale && !voci.includes(attuale) ? [...voci, attuale] : voci);
  const tendina = (k: "promo" | "proposta", titolo: string, voci: string[]) => (
    <label className="block"><span className="etichetta">{titolo}</span>
      <select className="campo" value={b[k]} onChange={(e) => imposta(k, e.target.value)}>
        <option value="">Nessuna</option>
        {con(voci, b[k]).map((x) => <option key={x}>{x}</option>)}
      </select></label>
  );
  const altri = Boolean(iniziale.promo || iniziale.proposta || iniziale.tag || iniziale.note);

  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const letto = valida(v);
      if ("errore" in letto) setErrore(letto.errore);
      else salva(letto.valori, b);
    }}>
      <div className="flex flex-wrap gap-x-8 gap-y-4">
      <Chip titolo="Operatore" valore={b.operatore} scegli={(x) => imposta("operatore", x)}
        voci={con(opzioni.operatori, b.operatore).map((x) => ({ valore: x, testo: x }))} />

      <Chip titolo="Categoria" valore={b.categoria} scegli={(x) => imposta("categoria", x)}
        voci={con(opzioni.categorie, b.categoria).map((x) => ({ valore: x, testo: x.charAt(0) + x.slice(1).toLowerCase() }))} />
      </div>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <Chip titolo="Importo" valore={b.importo} scegli={(x) => imposta("importo", x)}
          voci={opzioni.tagli.map((n) => ({ valore: scrivi(n), testo: `${scrivi(n)} €` }))} />
        <label className="-ml-5 w-32"><span className="etichetta">Altro importo</span>
          <input className="campo text-right text-xl" inputMode="decimal" autoComplete="off" placeholder="0"
            value={b.importo} onChange={(e) => imposta("importo", e.target.value)} /></label>
      </div>

      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <Chip<Metodo> titolo="Pagamento" valore={b.metodo} scegli={(x) => imposta("metodo", x)}
          voci={[{ valore: "CONTANTI", testo: "Contanti" }, { valore: "POS", testo: "POS" },
            { valore: "DIVISO", testo: "Diviso" }, { valore: "SATISPAY", testo: "Satispay" }, { valore: "BONIFICO", testo: "Bonifico" }, { valore: "NESSUNO", testo: "Non incassata" }]} />
        {b.metodo === "DIVISO" && (
          <label className="w-40"><span className="etichetta">Di cui contanti</span>
            <input className="campo text-right" inputMode="decimal" autoComplete="off" placeholder="0"
              value={b.contanti} onChange={(e) => imposta("contanti", e.target.value)} />
            <span className="text-sm">POS {euro(v.pos)}</span></label>
        )}
        <Chip<Bozza["esito"]> titolo="Esito" valore={b.esito} scegli={(x) => imposta("esito", x)}
          voci={[{ valore: "", testo: "Nessuno" }, { valore: "OK", testo: "OK" }, { valore: "KO", testo: "KO" }]} />
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block"><span className="etichetta">Cliente</span>
          <input className="campo" autoComplete="off" maxLength={100} value={b.cliente} onChange={(e) => imposta("cliente", e.target.value)} /></label>
        <label className="block"><span className="etichetta">Cellulare</span>
          <input className="campo" inputMode="tel" autoComplete="off" maxLength={30} value={b.cellulare}
            onChange={(e) => imposta("cellulare", e.target.value)} /></label>
        <label className="block"><span className="etichetta">Data</span>
          <input className="campo" type="date" required value={b.data} onChange={(e) => imposta("data", e.target.value)} /></label>
      </div>

      <details open={altri}>
        <summary className="min-h-12 cursor-pointer py-3 font-semibold text-azione">Promo, proposta, tag e note</summary>
        <div className="grid gap-3 sm:grid-cols-2">
          {tendina("promo", "Promo attiva", opzioni.promo)}
          {tendina("proposta", "Proposta commerciale", opzioni.proposte)}
          <label className="block"><span className="etichetta">Tag</span>
            <select className="campo" value={b.tag} onChange={(e) => imposta("tag", e.target.value)}>
              <option value="">Nessuno</option>
              {opzioni.tag.map((t) => <option key={t.id} value={t.id}>{t.valore}</option>)}
              {b.tag && !opzioni.tag.some((t) => String(t.id) === b.tag) && <option value={b.tag}>Tag non più attivo</option>}
            </select></label>
          <label className="block"><span className="etichetta">Note</span>
            <input className="campo" maxLength={500} value={b.note} onChange={(e) => imposta("note", e.target.value)} /></label>
        </div>
      </details>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone min-h-14 w-full text-lg">{testoSalva}{v.importo > 0 ? ` ${euro(v.importo)}` : ""}</button>
    </form>
  );
}
