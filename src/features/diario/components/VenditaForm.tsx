"use client";

import { useState } from "react";
import { euro, leggiImporto } from "@/features/cassa/model";
import { valida, type Opzioni, type Riga, type Valori } from "../model";
import { Chip } from "@/components/ui/Chip";
import { Icona } from "@/components/ui/Icona";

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

const maiuscola = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
const NOME_METODO: Record<Metodo, string> = { CONTANTI: "Contanti", POS: "POS", DIVISO: "Diviso", SATISPAY: "Satispay", BONIFICO: "Bonifico", NESSUNO: "Non incassata" };
const ALTRI_METODI: Metodo[] = ["DIVISO", "SATISPAY", "BONIFICO", "NESSUNO"];
const TASTI = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ",", "0", "canc"] as const;

/** Prima importo e pagamento, poi Registra. Tutto il resto è riassunto in una riga e si apre solo se serve. */
export function VenditaForm({ iniziale, opzioni, testoSalva, salva, completo = false, guida = false }: {
  iniziale: Bozza; opzioni: Opzioni; testoSalva: string; salva: (v: Valori, b: Bozza) => void; completo?: boolean; guida?: boolean;
}) {
  const [b, setB] = useState(iniziale);
  const [errore, setErrore] = useState<string | null>(null);
  const tagli = [...opzioni.tagli].sort((x, y) => x - y).slice(0, 5).map(scrivi);
  const [tastiera, setTastiera] = useState(Boolean(iniziale.importo) && !tagli.includes(iniziale.importo));
  const [altroPagamento, setAltroPagamento] = useState(ALTRI_METODI.includes(iniziale.metodo));
  const [dettagli, setDettagli] = useState(completo);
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
  function premi(t: (typeof TASTI)[number]) {
    const x = b.importo;
    if (t === "canc") imposta("importo", x.slice(0, -1));
    else if (t === ",") { if (!x.includes(",")) imposta("importo", (x || "0") + ","); }
    else if (!/,\d{2}$/.test(x) && x.length < 8) imposta("importo", x === "0" ? t : x + t);
  }
  const riassunto = [b.operatore || "Scegli l'operatore", b.categoria.toLowerCase(), b.data === iniziale.data && !completo ? "oggi" : b.data.split("-").reverse().join("/"),
    b.cliente, b.cellulare, b.esito && `esito ${b.esito}`, b.promo, b.proposta, opzioni.tag.find((t) => String(t.id) === b.tag)?.valore, b.note && "con note"].filter(Boolean).join(", ");
  const grande = "premi min-h-15 rounded-xl border text-lg font-medium";
  const colore = (su: boolean) => (su ? "border-azione bg-azione text-su" : "border-linea bg-carta");

  return (
    <form className="space-y-5" onSubmit={(e) => {
      e.preventDefault();
      const letto = valida(v);
      if ("errore" in letto) setErrore(letto.errore);
      else salva(letto.valori, b);
    }}>
      {guida && <p role="status" className="rounded-lg bg-azione/12 px-4 py-3 font-medium">{v.importo > 0 ? "2. Controlla come paga il cliente, poi tocca Registra." : "1. Tocca l'importo che paga il cliente."}</p>}
      <div>
        <label className="flex items-baseline justify-center gap-2"><span className="sr-only">Importo in euro</span>
          {/* inputMode none: la tastiera dell'iPad non copre la schermata, quella fisica funziona */}
          <input className={`titolo min-w-0 bg-transparent text-right text-5xl tabular-nums placeholder:text-linea ${b.importo ? "" : "text-tenue"}`} style={{ width: `${Math.max(2, b.importo.length + 1)}ch`, outline: "none" }}
            inputMode="none" autoComplete="off" placeholder="0" maxLength={9} value={b.importo} onChange={(e) => imposta("importo", e.target.value)} />
          <span className="titolo text-3xl text-tenue">€</span></label>
        <div role="group" aria-label="Importi pronti" className="mt-4 grid grid-cols-3 gap-2">
          {tagli.map((n) => <button key={n} type="button" aria-pressed={b.importo === n} className={`${grande} ${colore(b.importo === n)}`} onClick={() => { setTastiera(false); imposta("importo", n); }}>{n} €</button>)}
          <button type="button" aria-expanded={tastiera} className={`${grande} ${tastiera ? "border-azione bg-carta text-azione" : "border-linea bg-carta"}`} onClick={() => { if (!tastiera) imposta("importo", ""); setTastiera(!tastiera); }}>Altro</button>
        </div>
        {tastiera && (
          <div className="arriva mt-2 grid grid-cols-3 gap-2 rounded-xl bg-fondo p-2">
            {TASTI.map((t) => <button key={t} type="button" aria-label={t === "canc" ? "Cancella una cifra" : t === "," ? "Virgola" : t} className="premi grid min-h-13 place-items-center rounded-lg bg-carta text-xl font-medium" onClick={() => premi(t)}>{t === "canc" ? <Icona nome="cancella" /> : t}</button>)}
          </div>
        )}
      </div>

      <div>
        <div role="group" aria-label="Pagamento" className="grid grid-cols-3 gap-2">
          {(["CONTANTI", "POS"] as const).map((m) => <button key={m} type="button" aria-pressed={b.metodo === m} className={`${grande} ${colore(b.metodo === m)}`} onClick={() => { setAltroPagamento(false); imposta("metodo", m); }}>{NOME_METODO[m]}</button>)}
          <button type="button" aria-expanded={altroPagamento} className={`${grande} ${ALTRI_METODI.includes(b.metodo) ? colore(true) : colore(false)}`} onClick={() => setAltroPagamento(!altroPagamento)}>{ALTRI_METODI.includes(b.metodo) ? NOME_METODO[b.metodo] : "Altro"}</button>
        </div>
        {altroPagamento && (
          <div className="arriva mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
            {ALTRI_METODI.map((m) => <button key={m} type="button" aria-pressed={b.metodo === m} className={`premi min-h-12 rounded-lg border font-medium ${colore(b.metodo === m)}`} onClick={() => { imposta("metodo", m); if (m !== "DIVISO") setAltroPagamento(false); }}>{NOME_METODO[m]}</button>)}
          </div>
        )}
        {b.metodo === "DIVISO" && (
          <label className="mt-3 flex flex-wrap items-center gap-3"><span className="font-medium">Di cui contanti</span>
            <input className="campo w-28 text-right" inputMode="decimal" autoComplete="off" placeholder="0" value={b.contanti} onChange={(e) => imposta("contanti", e.target.value)} />
            <span className="text-tenue">e {euro(v.pos)} con il POS</span></label>
        )}
      </div>

      <div className="border-y border-linea">
        {!completo && <button type="button" aria-expanded={dettagli} className="flex min-h-12 w-full items-center gap-3 text-left" onClick={() => setDettagli(!dettagli)}>
          <span className={`min-w-0 flex-1 truncate ${b.operatore ? "" : "font-medium text-errore"}`}>{riassunto}</span><span className="font-medium text-azione">{dettagli ? "Meno" : "Cambia"}</span></button>}
        {dettagli && (
          <div className="space-y-4 pb-4 pt-2">
            <Chip titolo="Operatore" valore={b.operatore} scegli={(x) => imposta("operatore", x)} voci={con(opzioni.operatori, b.operatore).map((x) => ({ valore: x, testo: x }))} />
            <Chip titolo="Categoria" valore={b.categoria} scegli={(x) => imposta("categoria", x)} voci={con(opzioni.categorie, b.categoria).map((x) => ({ valore: x, testo: maiuscola(x) }))} />
            <Chip<Bozza["esito"]> titolo="Esito" valore={b.esito} scegli={(x) => imposta("esito", x)} voci={[{ valore: "", testo: "Nessuno" }, { valore: "OK", testo: "OK" }, { valore: "KO", testo: "KO" }]} />
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block"><span className="etichetta">Cliente</span>
                <input className="campo" autoComplete="off" maxLength={100} value={b.cliente} onChange={(e) => imposta("cliente", e.target.value)} /></label>
              <label className="block"><span className="etichetta">Cellulare</span>
                <input className="campo" inputMode="tel" autoComplete="off" maxLength={30} value={b.cellulare} onChange={(e) => imposta("cellulare", e.target.value)} /></label>
              {tendina("promo", "Promo attiva", opzioni.promo)}
              {tendina("proposta", "Proposta commerciale", opzioni.proposte)}
              <label className="block"><span className="etichetta">Tag</span>
                <select className="campo" value={b.tag} onChange={(e) => imposta("tag", e.target.value)}>
                  <option value="">Nessuno</option>
                  {opzioni.tag.map((t) => <option key={t.id} value={t.id}>{t.valore}</option>)}
                  {b.tag && !opzioni.tag.some((t) => String(t.id) === b.tag) && <option value={b.tag}>Tag non più attivo</option>}
                </select></label>
              <label className="block"><span className="etichetta">Data</span>
                <input className="campo" type="date" required value={b.data} onChange={(e) => imposta("data", e.target.value)} /></label>
              <label className="block sm:col-span-2"><span className="etichetta">Note</span>
                <input className="campo" maxLength={500} value={b.note} onChange={(e) => imposta("note", e.target.value)} /></label>
            </div>
          </div>
        )}
      </div>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone min-h-15 w-full rounded-xl text-lg">{testoSalva}{v.importo > 0 ? ` ${euro(v.importo)}` : ""}</button>
    </form>
  );
}
