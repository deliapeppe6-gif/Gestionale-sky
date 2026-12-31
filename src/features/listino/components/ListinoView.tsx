"use client";

import { useDeferredValue, useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Griglia } from "@/components/ui/Griglia";
import { SceltaVista } from "@/components/ui/SceltaVista";
import { Vuoto } from "@/components/ui/Vuoto";
import { Drawer } from "@/components/ui/Drawer";
import { euro, leggiImporto } from "@/features/cassa/model";
import { useAzione } from "@/lib/useAzione";
import { importaListino, salvaVoceListino } from "../actions";
import { esamina, type Dati, type Esame, type VoceListino } from "../model";

const VUOTA: VoceListino = { id: 0, categoria: "", codice: "", descrizione: "", importo: null, vincoli: null, attivo: true };

export function ListinoView({ voci, admin }: { voci: VoceListino[]; admin: boolean }) {
  const [cerca, setCerca] = useState("");
  const [categoria, setCategoria] = useState("");
  const [griglia, setGriglia] = useState(false);
  const rapida = useAzione();
  const modifica = (v: VoceListino, x: Partial<VoceListino>) => rapida.esegui(() => salvaVoceListino({ ...v, ...x }, false), undefined, undefined, "Voce salvata");
  const [archiviate, setArchiviate] = useState(false);
  const [copiato, setCopiato] = useState<number | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [pannello, setPannello] = useState<VoceListino | "importa" | null>(null);
  const t = useDeferredValue(cerca).trim().toLowerCase();
  const categorie = [...new Set(voci.map((v) => v.categoria))].sort();
  const visibili = voci.filter((v) => v.attivo !== archiviate && (!categoria || v.categoria === categoria) &&
    (!t || [v.codice, v.descrizione, v.vincoli, v.categoria].some((x) => x?.toLowerCase().includes(t))));

  async function copia(v: VoceListino) {
    try {
      await navigator.clipboard.writeText(v.codice);
      setErrore(null); setCopiato(v.id);
      setTimeout(() => setCopiato((x) => (x === v.id ? null : x)), 1500);
    } catch { setErrore("Copia non consentita dal browser: tieni premuto sul codice per copiarlo."); }
  }

  return (
    <div className="space-y-4">
      <input className="campo min-h-14 text-lg" type="search" aria-label="Cerca nel listino" placeholder="Cerca codice, offerta o vincolo" value={cerca} onChange={(e) => setCerca(e.target.value)} />
      <Chip titolo="Categoria" valore={categoria} scegli={setCategoria} voci={[{ valore: "", testo: "Tutte" }, ...categorie.map((c) => ({ valore: c, testo: c.charAt(0) + c.slice(1).toLowerCase() }))]} />
      {admin && <div className="flex flex-wrap items-center gap-2">
        <SceltaVista viste={["elenco", "griglia"]} valore={griglia ? "griglia" : "elenco"} scegli={(v) => setGriglia(v === "griglia")} />
        <button className="bottone" onClick={() => setPannello(VUOTA)}>Nuova voce</button>
        <button className="bottone-chiaro" onClick={() => setPannello("importa")}>Importa CSV</button>
        <button className={archiviate ? "bottone" : "bottone-chiaro"} aria-pressed={archiviate} onClick={() => setArchiviate(!archiviate)}>Archiviate</button></div>}
      {rapida.errore && <p role="alert" className="text-errore">{rapida.errore}</p>}
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      {griglia && admin ? <Griglia nome="listino" righe={visibili} apri={setPannello} colonne={[
        { chiave: "codice", titolo: "Codice", valore: (v) => v.codice }, { chiave: "categoria", titolo: "Categoria", valore: (v) => v.categoria, modifica: { scelte: categorie.map((c) => ({ valore: c, testo: c })), salva: (v, x) => modifica(v, { categoria: x }) } },
        { chiave: "descrizione", titolo: "Descrizione", valore: (v) => v.descrizione, modifica: { salva: (v, x) => modifica(v, { descrizione: x }) } },
        { chiave: "importo", titolo: "Importo", tipo: "euro", valore: (v) => v.importo, modifica: { salva: (v, x) => modifica(v, { importo: x ? Number(x) : null }) } },
        { chiave: "vincoli", titolo: "Vincoli", valore: (v) => v.vincoli, modifica: { salva: (v, x) => modifica(v, { vincoli: x }) } }]} /> : visibili.length === 0 ? <Vuoto icona="listino" titolo="Nessuna voce trovata" /> : (
        <ul className="divide-y divide-linea pannello">{visibili.map((v) => (
          <li key={v.id} className="flex items-center gap-3 px-3 py-2">
            <span className="min-w-0 flex-1"><strong className="select-text">{v.codice}</strong>
              <span className="block text-sm">{[v.descrizione, v.vincoli].filter(Boolean).join(", ")}</span></span>
            {v.importo !== null && <strong>{euro(v.importo)}</strong>}
            <button className={`min-h-12 w-24 rounded-md font-semibold ${copiato === v.id ? "bg-ok text-su" : "border border-linea text-azione"}`} onClick={() => void copia(v)}>{copiato === v.id ? "Copiato" : "Copia"}</button>
            {admin && <button className="min-h-12 px-2 font-semibold text-azione" onClick={() => setPannello(v)}>Modifica</button>}
          </li>
        ))}</ul>
      )}
      {pannello === "importa" && <Drawer titolo="Importa CSV" chiudi={() => setPannello(null)}><Importa voci={voci} fatto={() => setPannello(null)} /></Drawer>}
      {pannello && pannello !== "importa" && <Drawer titolo={pannello.id ? "Modifica voce" : "Nuova voce"} chiudi={() => setPannello(null)}>
        <FormVoce iniziale={pannello} categorie={categorie} fatto={() => setPannello(null)} /></Drawer>}
    </div>
  );
}

function FormVoce({ iniziale, categorie, fatto }: { iniziale: VoceListino; categorie: string[]; fatto: () => void }) {
  const [v, setV] = useState(iniziale);
  const [importo, setImporto] = useState(iniziale.importo === null ? "" : String(iniziale.importo).replace(".", ","));
  const { inCorso, errore, setErrore, esegui } = useAzione();
  const nuova = !iniziale.id;
  function salva(attivo: boolean) {
    const n = importo.trim() ? leggiImporto(importo) : null;
    if (importo.trim() && n === null) return setErrore("Scrivi l'importo come 12,50.");
    esegui(() => salvaVoceListino({ ...v, importo: n, attivo }, nuova), undefined, fatto, "Voce salvata");
  }
  const campo = (k: "categoria" | "codice" | "descrizione" | "vincoli", titolo: string, extra: object = {}) => (
    <label className="block"><span className="etichetta">{titolo}</span><input className="campo" value={v[k] ?? ""} onChange={(e) => setV({ ...v, [k]: e.target.value })} {...extra} /></label>);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); salva(v.attivo); }}>
      {campo("categoria", "Categoria", { required: true, maxLength: 40, list: "categorie" })}
      <datalist id="categorie">{categorie.map((c) => <option key={c} value={c} />)}</datalist>
      {campo("codice", "Codice o nome", { required: true, maxLength: 60 })}
      {campo("descrizione", "Descrizione", { maxLength: 300 })}
      <label className="block"><span className="etichetta">Importo</span><input className="campo text-right" inputMode="decimal" value={importo} onChange={(e) => setImporto(e.target.value)} /></label>
      {campo("vincoli", "Vincoli", { maxLength: 300 })}
      <p className="text-sm">Le voci di categoria RICARICA con un importo diventano i pulsanti rapidi in Vendite.</p>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone w-full" disabled={inCorso}>Salva voce</button>
      {!nuova && <button type="button" className="bottone-chiaro w-full" disabled={inCorso} onClick={() => salva(!v.attivo)}>{v.attivo ? "Archivia" : "Riattiva"}</button>}
    </form>
  );
}

function Importa({ voci, fatto }: { voci: VoceListino[]; fatto: () => void }) {
  const [esame, setEsame] = useState<Esame[] | null>(null);
  const { inCorso, errore, setErrore, esegui } = useAzione();
  const buone = (esame ?? []).filter((e) => e.dati && (e.esito === "nuova" || e.esito === "cambia"));
  const gruppo = (q: Esame["esito"], titolo: string) => {
    const x = (esame ?? []).filter((e) => e.esito === q);
    return x.length > 0 && <details open={q === "scarto" || q === "cambia"} className="pannello p-3"><summary className="min-h-10 cursor-pointer font-bold">{titolo}: {x.length}</summary>
      <ul className="text-sm">{x.slice(0, 100).map((e) => <li key={e.riga}>Riga {e.riga}: {e.dettaglio}</li>)}</ul></details>;
  };
  return (
    <div className="space-y-4">
      <p>Il file deve avere nella prima riga: categoria;codice;descrizione;importo;vincoli. Prima vedi l&apos;anteprima, poi confermi.</p>
      <input className="campo py-2" type="file" accept=".csv,text/csv,text/plain" onChange={async (e) => {
        const f = e.target.files?.[0];
        setEsame(null); setErrore(null);
        if (!f) return;
        if (f.size > 1_000_000) return setErrore("File troppo grande (massimo 1 MB).");
        const x = esamina(await f.text(), voci);
        if (typeof x === "string") setErrore(x); else setEsame(x);
      }} />
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      {esame && <>{gruppo("scarto", "Righe scartate")}{gruppo("cambia", "Voci che cambiano")}{gruppo("nuova", "Voci nuove")}{gruppo("uguale", "Già uguali")}
        <button className="bottone w-full" disabled={inCorso || !buone.length} onClick={() => esegui(() => importaListino(buone.map((b) => b.dati as Dati)), undefined, fatto, "Listino aggiornato")}>
          {buone.length ? `Importa ${buone.length} voci` : "Niente da importare"}</button></>}
    </div>
  );
}
