"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icona } from "./Icona";

type Avviso = { id: number; testo: string; annulla?: () => void; azione: string } | null;
let attuale: Avviso = null;
const ascolta = new Set<() => void>();
const cambia = (a: Avviso) => { attuale = a; ascolta.forEach((f) => f()); };

/** Messaggio breve in basso. Con `annulla` resta più a lungo e offre di tornare indietro. */
export const avvisa = (testo: string, annulla?: () => void, azione = "Annulla") => cambia({ id: Date.now(), testo, annulla, azione });

export function Avvisi() {
  const a = useSyncExternalStore((f) => { ascolta.add(f); return () => { ascolta.delete(f); }; }, () => attuale, () => null);
  useEffect(() => {
    if (!a) return;
    const t = setTimeout(() => attuale?.id === a.id && cambia(null), a.annulla ? 6000 : 2800);
    return () => clearTimeout(t);
  }, [a]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[max(1rem,env(safe-area-inset-top))] z-50 flex justify-center px-4 md:left-60 print:hidden">
      {a && (
        <p key={a.id} className="arriva pointer-events-auto flex min-h-12 items-center gap-3 rounded-lg bg-notte px-4 text-white ring-1 ring-white/15">
          {a.testo}
          {a.annulla && <button className="min-h-12 px-2 font-semibold underline" onClick={() => { const f = a.annulla; cambia(null); f?.(); }}>{a.azione}</button>}
          <button className="grid size-11 place-items-center" aria-label="Chiudi avviso" onClick={() => cambia(null)}><Icona nome="chiudi" className="size-4" /></button>
        </p>
      )}
    </div>
  );
}
