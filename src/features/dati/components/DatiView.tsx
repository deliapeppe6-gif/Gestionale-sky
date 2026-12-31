"use client";

import { Vuoto } from "@/components/ui/Vuoto";
import { useEffect, useRef, useState, useTransition } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { chiedi, eliminaVista, fissaVista, leggi, salvaVista } from "../actions";
import { descriviFiltro, descriviMisura, fonteDi, FONTI, pianoVuoto, type Filtro, type Funzione, type NomeFonte, type Piano } from "../catalogo";
import type { Risultato } from "../esegui";
import type { Vista } from "../viste";
import { FiltroForm } from "./FiltroForm";
import { Tabella } from "./Tabella";

const ESEMPI = ["Clienti con solo P. IVA", "Chiusure con ammanco > 10 € questo mese", "Resi aperti da più di 7 giorni",
  "Chi ha fatto più ricariche ieri", "Totale ricariche questo mese per operatore"];
const SENZA_RETE = "Connessione assente. Riprova.";

type Pannello = { tipo: "filtro"; indice: number | null } | { tipo: "opzioni" } | { tipo: "salva" };

export function DatiView({ viste, admin, iniziale, daAssistente = false }: { viste: Vista[]; admin: boolean; iniziale: Vista | null; daAssistente?: boolean }) {
  const [domanda, setDomanda] = useState(iniziale?.nome ?? "");
  const [piano, setPiano] = useState<Piano | null>(iniziale?.piano ?? null);
  const [risultato, setRisultato] = useState<Risultato | null>(null);
  const [avviso, setAvviso] = useState<string | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [pannello, setPannello] = useState<Pannello | null>(null);
  const [inCorso, setInCorso] = useState(false);
  const [salvando, avvia] = useTransition();
  const richiesta = useRef(0); // una risposta superata da una richiesta più nuova viene ignorata

  async function invia(testo: string, contesto: string | null) {
    if (!testo.trim()) return;
    const mia = ++richiesta.current;
    setDomanda(testo); setInCorso(true); setErrore(null); setAvviso(null);
    const r = await chiedi(testo, contesto).catch(() => ({ errore: SENZA_RETE }));
    if (mia !== richiesta.current) return;
    setInCorso(false);
    if ("errore" in r) return setErrore(r.errore);
    setPiano(r.piano); setRisultato(r.risultato); setAvviso(r.avviso);
  }

  /** I chip cambiano subito; se la lettura fallisce si torna a filtri e dati di prima. */
  async function applica(nuovo: Piano) {
    const prima = piano;
    const mia = ++richiesta.current;
    setPannello(null); setPiano(nuovo); setInCorso(true); setErrore(null); setAvviso(null);
    const r = await leggi(nuovo, 0).catch(() => null);
    if (mia !== richiesta.current) return;
    setInCorso(false);
    if (r) setRisultato(r);
    else { setPiano(prima); setErrore("Filtro non applicato. Controlla il valore o la connessione."); }
  }

  async function altre() {
    if (!piano || !risultato) return;
    const mia = ++richiesta.current;
    setInCorso(true);
    const r = await leggi(piano, risultato.righe.length).catch(() => null);
    if (mia !== richiesta.current) return;
    setInCorso(false);
    if (r) setRisultato({ ...r, righe: [...risultato.righe, ...r.righe] });
    else setErrore(SENZA_RETE);
  }

  useEffect(() => {
    let passato: Piano | null = null;
    try { passato = JSON.parse(sessionStorage.getItem("piano") ?? "null"); sessionStorage.removeItem("piano"); } catch { /* memoria non disponibile */ }
    if (passato && daAssistente) {
      setPiano(passato);
      void applica(passato);
    } else if (iniziale) void applica(iniziale.piano);
    // solo all'apertura della pagina
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const conFiltri = (filtri: Filtro[]) => piano && applica({ ...piano, filtri });
  const suVista = (azione: () => Promise<string | null>) =>
    avvia(async () => { setErrore(await azione().catch(() => SENZA_RETE)); });

  return (
    <div className="space-y-4">
      <form role="search" className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void invia(domanda, piano?.fonte ?? null); }}>
        <input className="campo min-h-14 text-lg" type="search" aria-label="Domanda" enterKeyHint="search" autoComplete="off" maxLength={300}
          placeholder="Scrivi cosa vuoi trovare" value={domanda} onChange={(e) => setDomanda(e.target.value)} />
        <button className="bottone" disabled={inCorso}>Chiedi</button>
      </form>

      {viste.length > 0 && (
        <section aria-label="Viste salvate">
          <h2 className="mb-2 font-bold">Viste salvate</h2>
          <ul className="divide-y divide-linea pannello">
            {viste.map((v) => (
              <li key={v.id} className="flex flex-wrap items-center gap-x-2 px-3">
                <button className="min-h-12 flex-1 text-left font-semibold" onClick={() => { setDomanda(v.nome); void applica(v.piano); }}>
                  {v.nome}{v.condivisa && <span className="ml-2 text-sm font-normal">condivisa</span>}
                </button>
                {v.mia && <button className="min-h-12 px-2 text-azione" disabled={salvando} aria-pressed={v.fissata}
                  onClick={() => suVista(() => fissaVista(v.id, !v.fissata))}>{v.fissata ? "Togli da Dashboard" : "Metti in Dashboard"}</button>}
                {(v.mia || admin) && <button className="min-h-12 px-2 text-errore" disabled={salvando}
                  onClick={() => confirm(`Eliminare la vista "${v.nome}"?`) && suVista(() => eliminaVista(v.id))}>Elimina</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {!piano && !inCorso && (
        <section>
          <h2 className="mb-2 font-bold">Prova con</h2>
          <div className="flex flex-wrap gap-2">
            {ESEMPI.map((x) => <button key={x} className="bottone-chiaro" onClick={() => void invia(x, null)}>{x}</button>)}
          </div>
        </section>
      )}

      {piano && (
        <div className="flex flex-wrap items-center gap-2">
          <button className="min-h-12 rounded-lg bg-azione px-4 font-medium text-su" onClick={() => setPannello({ tipo: "opzioni" })}>
            {fonteDi(piano.fonte).titolo}: {descriviMisura(piano)}
          </button>
          {piano.filtri.map((f, i) => (
            <span key={`${f.col}${f.op}${f.val}${i}`} className="inline-flex rounded-lg border border-azione bg-carta">
              <button className="min-h-12 pl-4 pr-1 font-semibold" onClick={() => setPannello({ tipo: "filtro", indice: i })}>
                {descriviFiltro(piano.fonte, f)}</button>
              <button className="min-h-12 min-w-12 text-xl text-azione" aria-label={`Togli ${descriviFiltro(piano.fonte, f)}`}
                onClick={() => conFiltri(piano.filtri.filter((_, x) => x !== i))}>×</button>
            </span>
          ))}
          <button className="min-h-12 px-3 font-semibold text-azione" onClick={() => setPannello({ tipo: "filtro", indice: null })}>Aggiungi filtro</button>
        </div>
      )}

      {avviso && <p role="status" className="rounded-2xl bg-giallo p-3">{avviso}</p>}
      {errore && <p role="alert" className="text-errore">{errore}</p>}

      {inCorso && !risultato && <div className="h-64 bg-carta motion-safe:animate-pulse" aria-hidden />}
      {piano && risultato && (
        <section aria-busy={inCorso} className={`space-y-3 transition-opacity ${inCorso ? "opacity-60" : ""}`}>
          <div className="flex flex-wrap items-center gap-2">
            <p className="mr-auto" role="status">
              {risultato.totale} {piano.misura ? "risultati" : "righe"}
              {risultato.righe.length < risultato.totale && `, mostrati i primi ${risultato.righe.length}`}
            </p>
            <button className="bottone-chiaro" onClick={() => setPannello({ tipo: "salva" })}>Salva vista</button>
            <form method="post" action="/dati/export" className="flex gap-2">
              <input type="hidden" name="piano" value={JSON.stringify(piano)} />
              <button className="bottone-chiaro" name="formato" value="xlsx">Excel</button>
              <button className="bottone-chiaro" name="formato" value="csv">CSV</button>
            </form>
          </div>
          {risultato.parziale && <p className="rounded-2xl bg-giallo p-3">Troppe righe: il calcolo usa solo le prime 20.000. Restringi il periodo.</p>}
          {risultato.righe.length ? <Tabella risultato={risultato} />
            : <Vuoto icona="dati" titolo="Nessun risultato" testo="Togli un filtro per allargare la ricerca." />}
          {!piano.misura && risultato.righe.length > 0 && risultato.righe.length < risultato.totale &&
            <button className="bottone-chiaro w-full" disabled={inCorso} onClick={() => void altre()}>Mostra altre righe</button>}
        </section>
      )}

      {piano && pannello?.tipo === "filtro" && (
        <Drawer titolo={pannello.indice === null ? "Nuovo filtro" : "Modifica filtro"} chiudi={() => setPannello(null)}>
          <FiltroForm fonte={piano.fonte} iniziale={pannello.indice === null ? null : piano.filtri[pannello.indice]}
            applica={(f) => conFiltri(pannello.indice === null ? [...piano.filtri, f] : piano.filtri.map((x, i) => (i === pannello.indice ? f : x)))} />
        </Drawer>
      )}
      {piano && pannello?.tipo === "opzioni" && (
        <Drawer titolo="Cosa mostrare" chiudi={() => setPannello(null)}>
          <Opzioni piano={piano} admin={admin} applica={(p) => void applica(p)} />
        </Drawer>
      )}
      {piano && pannello?.tipo === "salva" && (
        <Drawer titolo="Salva vista" chiudi={() => setPannello(null)}>
          <form className="space-y-4" action={(form) => {
            const nome = String(form.get("nome"));
            const condivisa = form.get("condivisa") === "on";
            setPannello(null);
            suVista(() => salvaVista(nome, piano, condivisa));
          }}>
            <label className="block"><span className="etichetta">Nome</span>
              <input className="campo" name="nome" required maxLength={60} defaultValue={domanda.slice(0, 60)} /></label>
            <label className="flex min-h-12 items-center gap-3"><input type="checkbox" name="condivisa" className="size-6" />
              Visibile a tutto il negozio</label>
            <button className="bottone w-full">Salva vista</button>
          </form>
        </Drawer>
      )}
    </div>
  );
}

function Opzioni({ piano, admin, applica }: { piano: Piano; admin: boolean; applica: (p: Piano) => void }) {
  const [p, setP] = useState(piano);
  const colonne = Object.entries(fonteDi(p.fonte).colonne);
  const numeriche = colonne.filter(([, c]) => c.tipo === "numero");
  const misura = p.misura ? `${p.misura.fn}:${p.misura.col}` : "";
  const gruppo = (i: number, v: string) => {
    const g = [...p.gruppi];
    if (v) g[i] = v; else g.splice(i);
    setP({ ...p, gruppi: [...new Set(g)] });
  };
  const scelte = p.colonne.length ? p.colonne : colonne.map(([k]) => k);

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); applica(p); }}>
      <label className="block"><span className="etichetta">Dati</span>
        <select className="campo" value={p.fonte} onChange={(e) => setP(pianoVuoto(e.target.value as NomeFonte))}>
          {FONTI.filter((f) => admin || !fonteDi(f).soloAdmin).map((f) => <option key={f} value={f}>{fonteDi(f).titolo}</option>)}
        </select></label>
      <label className="block"><span className="etichetta">Mostra</span>
        <select className="campo" value={misura} onChange={(e) => {
          const [fn, col] = e.target.value.split(":");
          setP({ ...p, ordina: null, gruppi: fn ? p.gruppi : [], misura: fn ? { fn: fn as Funzione, col } : null });
        }}>
          <option value="">Elenco righe</option>
          <option value="conta:">Numero di righe</option>
          {numeriche.map(([k, c]) => <option key={`s${k}`} value={`somma:${k}`}>Somma {c.titolo}</option>)}
          {numeriche.map(([k, c]) => <option key={`m${k}`} value={`media:${k}`}>Media {c.titolo}</option>)}
        </select></label>

      {p.misura ? [0, 1].map((i) => (i === 0 || p.gruppi.length > 0) && (
        <label key={i} className="block"><span className="etichetta">{i === 0 ? "Raggruppa per" : "e poi per"}</span>
          <select className="campo" value={p.gruppi[i] ?? ""} onChange={(e) => gruppo(i, e.target.value)}>
            <option value="">Nessun gruppo</option>
            {colonne.map(([k, c]) => <option key={k} value={k}>{c.titolo}</option>)}
          </select></label>
      )) : (
        <>
          <label className="block"><span className="etichetta">Ordina per</span>
            <select className="campo" value={p.ordina ? `${p.ordina.col}:${p.ordina.giu}` : ""} onChange={(e) => {
              const [col, giu] = e.target.value.split(":");
              setP({ ...p, ordina: col ? { col, giu: giu === "true" } : null });
            }}>
              <option value="">Più recenti</option>
              {colonne.flatMap(([k, c]) => [
                <option key={`${k}g`} value={`${k}:true`}>{c.titolo}, dal più alto</option>,
                <option key={`${k}s`} value={`${k}:false`}>{c.titolo}, dal più basso</option>,
              ])}
            </select></label>
          <fieldset><legend className="etichetta">Colonne</legend>
            <div className="grid grid-cols-2 gap-x-3">
              {colonne.map(([k, c]) => (
                <label key={k} className="flex min-h-12 items-center gap-3">
                  <input type="checkbox" className="size-6" checked={scelte.includes(k)}
                    onChange={(e) => {
                      const nuove = colonne.map(([x]) => x).filter((x) => (x === k ? e.target.checked : scelte.includes(x)));
                      if (nuove.length) setP({ ...p, colonne: nuove.length === colonne.length ? [] : nuove });
                    }} />{c.titolo}</label>
              ))}
            </div></fieldset>
        </>
      )}
      <button className="bottone w-full">Applica</button>
    </form>
  );
}
