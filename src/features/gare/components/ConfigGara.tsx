"use client";

import { useState } from "react";
import { useAzione } from "@/lib/useAzione";
import { eliminaVoce, salvaConfigurazione } from "../actions";
import type { Gara, Soglia, Voce } from "../model";

const numero = (t: string) => { const n = Number(t.replace(",", ".")); return t.trim() && Number.isFinite(n) ? n : NaN; };

function Campo({ titolo, valore, cambia, vuoto }: { titolo: string; valore: number | null; cambia: (n: number | null) => void; vuoto?: string }) {
  const [t, setT] = useState(valore === null ? "" : String(valore).replace(".", ","));
  return (
    <label className="block"><span className="etichetta">{titolo}</span>
      <input className="campo text-right" inputMode="decimal" value={t} placeholder={vuoto}
        onChange={(e) => { setT(e.target.value); cambia(vuoto && !e.target.value.trim() ? null : numero(e.target.value)); }} /></label>
  );
}

export function ConfigGara({ gara, soglie, voci, fatto }: { gara: Gara; soglie: Soglia[]; voci: Voce[]; fatto: () => void }) {
  const [g, setG] = useState(gara);
  const [ss, setSs] = useState(soglie.map((s, i) => ({ ...s, chiave: i })));
  const [vv, setVv] = useState(voci);
  const { inCorso, errore, esegui } = useAzione();
  const cambia = (id: number, x: Partial<Voce>) => setVv((a) => a.map((v) => (v.id === id ? { ...v, ...x } : v)));

  return (
    <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaConfigurazione(g, ss, vv), undefined, fatto, "Gara aggiornata"); }}>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 font-bold">Obiettivi e proiezione</legend>
        <Campo titolo="Obiettivo punti" valore={g.target_punti} cambia={(n) => setG({ ...g, target_punti: n ?? NaN })} />
        <Campo titolo="Obiettivo SIM" valore={g.target_sim} cambia={(n) => setG({ ...g, target_sim: n ?? NaN })} />
        <Campo titolo="Obiettivo bundle" valore={g.target_bundle} cambia={(n) => setG({ ...g, target_bundle: n ?? NaN })} />
        <Campo titolo="Giorni del mese" valore={g.base_proiezione} cambia={(n) => setG({ ...g, base_proiezione: n ?? NaN })} />
        <Campo titolo="Giorni lavorati" vuoto="Automatico" valore={g.giorni_override} cambia={(n) => setG({ ...g, giorni_override: n })} />
        <Campo titolo="Punti extra Cinema / Sport" valore={g.peso_cinema_sport} cambia={(n) => setG({ ...g, peso_cinema_sport: n ?? NaN })} />
        <Campo titolo="Punti extra Calcio / UHD" valore={g.peso_calcio_uhd} cambia={(n) => setG({ ...g, peso_calcio_uhd: n ?? NaN })} />
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-bold">Soglie, in punti</legend>
        <div className="grid grid-cols-4 gap-3">
          {ss.map((s, i) => <Campo key={s.chiave} titolo={`Soglia ${i + 1}`} valore={s.punti_min}
            cambia={(n) => setSs((a) => a.map((x) => (x.chiave === s.chiave ? { ...x, punti_min: n ?? NaN } : x)))} />)}
        </div>
        <div className="mt-2 flex gap-2">
          <button type="button" className="bottone-chiaro" onClick={() => setSs([...ss, { livello: ss.length + 1, punti_min: (ss.at(-1)?.punti_min ?? 0) + 100, chiave: Date.now() }])}>Aggiungi soglia</button>
          {ss.length > 1 && <button type="button" className="bottone-chiaro" onClick={() => setSs(ss.slice(0, -1))}>Togli l&apos;ultima</button>}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 font-bold">Voci e punteggi</legend>
        <ul className="pannello divide-y divide-linea">
          {vv.map((v) => (
            <li key={v.id} className="grid grid-cols-[1fr_6rem] items-end gap-3 p-3">
              <label className="block"><span className="etichetta">{v.area} {v.segmento}</span>
                <input className="campo" maxLength={60} required value={v.nome} onChange={(e) => cambia(v.id, { nome: e.target.value })} /></label>
              <Campo titolo="Punti" valore={v.punteggio} cambia={(n) => cambia(v.id, { punteggio: n ?? NaN })} />
              <label className="flex min-h-12 items-center gap-3"><input type="checkbox" className="size-6" checked={v.raddoppio}
                onChange={(e) => cambia(v.id, { raddoppio: e.target.checked })} />Raddoppio</label>
              <button type="button" className="min-h-12 font-semibold text-errore" disabled={inCorso} onClick={() => {
                if (v.id <= 0) setVv(vv.filter((x) => x.id !== v.id));
                else if (confirm(`Eliminare la voce ${v.nome}?`)) esegui(() => eliminaVoce(v.id), undefined, () => setVv((a) => a.filter((x) => x.id !== v.id)));
              }}>Elimina</button>
              {v.id <= 0 && (
                <div className="col-span-2 grid grid-cols-2 gap-3">
                  <select className="campo" aria-label="Area" value={v.area} onChange={(e) => cambia(v.id, { area: e.target.value })}><option>Prospect</option><option>Parco</option></select>
                  <select className="campo" aria-label="Segmento" value={v.segmento} onChange={(e) => cambia(v.id, { segmento: e.target.value })}><option>Residenziali</option><option>Business</option></select>
                </div>
              )}
            </li>
          ))}
        </ul>
        <button type="button" className="bottone-chiaro mt-2" onClick={() => setVv([...vv, { id: -Date.now(), area: "Prospect", segmento: "Residenziali",
          nome: "", punteggio: 1, raddoppio: false, ordine: Math.max(0, ...vv.map((v) => v.ordine)) + 1 }])}>Aggiungi voce</button>
      </fieldset>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone w-full" disabled={inCorso}>{inCorso ? "Salvataggio" : "Salva gara"}</button>
    </form>
  );
}
