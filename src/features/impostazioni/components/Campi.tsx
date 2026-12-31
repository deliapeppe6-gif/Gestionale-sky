"use client";

import { useId, useState } from "react";
import { useAzione } from "@/lib/useAzione";

/** Mattoni delle impostazioni: ogni riga ha nome, spiegazione e comando, e si salva da sola. */
export function Gruppo({ titolo, testo, children }: { titolo: string; testo?: string; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <h2 className="titolo text-lg">{titolo}</h2>{testo && <p className="mb-2 max-w-prose text-sm text-tenue">{testo}</p>}
      <div className="pannello mt-2 divide-y divide-linea">{children}</div>
    </section>
  );
}

export function Voce({ nome, testo, children }: { nome: string; testo?: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2.5">
      <div className="min-w-44 flex-1"><p className="font-medium">{nome}</p>{testo && <p className="text-sm text-tenue">{testo}</p>}</div>{children}
    </div>
  );
}

export function Interruttore({ nome, testo, acceso, cambia, fermo = false }: { nome: string; testo?: string; acceso: boolean; cambia: (v: boolean) => void; fermo?: boolean }) {
  return (
    <button type="button" role="switch" aria-checked={acceso} disabled={fermo} onClick={() => cambia(!acceso)} className="flex min-h-14 w-full items-center gap-4 px-4 py-2.5 text-left disabled:opacity-60">
      <span className="flex-1"><span className="block font-medium">{nome}</span>{testo && <span className="block text-sm text-tenue">{testo}</span>}</span>
      <span className={`flex h-7 w-12 shrink-0 items-center rounded-full border p-0.5 transition-colors ${acceso ? "border-azione bg-azione" : "border-tenue bg-fondo"}`}>
        <span className={`size-5.5 rounded-full transition-transform ${acceso ? "translate-x-5 bg-su" : "bg-tenue"}`} /></span>
    </button>
  );
}

export function Segmenti<T extends string>({ nome, testo, voci, valore, scegli }: { nome: string; testo?: string; voci: { valore: T; testo: string }[]; valore: T; scegli: (v: T) => void }) {
  return (
    <Voce nome={nome} testo={testo}>
      <div role="group" aria-label={nome} className="flex flex-wrap rounded-lg border border-linea bg-fondo p-1">
        {voci.map((v) => <button key={v.valore} type="button" aria-pressed={v.valore === valore} onClick={() => scegli(v.valore)}
          className={`premi min-h-10 rounded-md px-3 font-medium ${v.valore === valore ? "bg-azione text-su" : "text-tenue"}`}>{v.testo}</button>)}
      </div>
    </Voce>
  );
}

export function Scelta({ nome, testo, voci, valore, scegli }: { nome: string; testo?: string; voci: { valore: string; testo: string }[]; valore: string; scegli: (v: string) => void }) {
  return <Voce nome={nome} testo={testo}><select className="campo w-auto max-w-60" aria-label={nome} value={valore} onChange={(e) => scegli(e.target.value)}>{voci.map((v) => <option key={v.valore} value={v.valore}>{v.testo}</option>)}</select></Voce>;
}

/** Testo o numero: il pulsante Salva compare solo quando c'è qualcosa da salvare. */
export function Modificabile({ nome, testo, valore, numero = false, largo = false, unita, salva }: { nome: string; testo?: string; valore: string; numero?: boolean; largo?: boolean; unita?: string; salva: (v: string) => Promise<string | null> }) {
  const [t, setT] = useState<string | null>(null);
  const { inCorso, errore, esegui } = useAzione();
  const id = useId();
  const ora = t ?? valore;
  return (
    <form className="px-4 py-2.5" onSubmit={(e) => { e.preventDefault(); if (t !== null) esegui(() => salva(numero ? t.trim().replace(",", ".") : t), undefined, () => setT(null), "Salvato"); }}>
      <div className={`flex flex-wrap items-center gap-x-4 gap-y-2 ${largo ? "" : "justify-between"}`}>
        <label htmlFor={id} className={largo ? "w-full" : "min-w-44 flex-1"}><span className="block font-medium">{nome}</span>{testo && <span className="block text-sm text-tenue">{testo}</span>}</label>
        {largo ? <textarea id={id} className="campo min-h-28" maxLength={2000} value={ora} onChange={(e) => setT(e.target.value)} />
          : <span className="flex items-center gap-2"><input id={id} className={`campo ${numero ? "w-24 text-right" : "w-60"}`} inputMode={numero ? "decimal" : undefined} maxLength={60} value={ora} onChange={(e) => setT(e.target.value)} />{unita && <span className="text-sm text-tenue">{unita}</span>}</span>}
        {t !== null && t !== valore && <span className="flex gap-2"><button className="bottone" disabled={inCorso}>Salva</button><button type="button" className="bottone-chiaro" onClick={() => setT(null)}>Annulla</button></span>}
      </div>
      {errore && <p role="alert" className="mt-1 text-errore">{errore}</p>}
    </form>
  );
}
