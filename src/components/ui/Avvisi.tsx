"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Icona } from "./Icona";

type Avviso = { id: number; testo: string } | null;
let attuale: Avviso = null;
const ascolta = new Set<() => void>();
const cambia = (a: Avviso) => { attuale = a; ascolta.forEach((f) => f()); };

/** Conferma breve in basso, da chiamare solo quando il salvataggio è davvero riuscito. */
export const avvisa = (testo: string) => cambia({ id: Date.now(), testo });

export function Avvisi() {
  const a = useSyncExternalStore((f) => { ascolta.add(f); return () => { ascolta.delete(f); }; }, () => attuale, () => null);
  useEffect(() => {
    if (!a) return;
    const t = setTimeout(() => attuale?.id === a.id && cambia(null), 2600);
    return () => clearTimeout(t);
  }, [a]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 bottom-40 z-50 flex justify-center px-4 md:bottom-24 md:left-60 print:hidden">
      {a && (
        <p key={a.id} className="arriva flex items-center gap-3 rounded-full bg-inchiostro py-3 pl-3 pr-6 text-lg font-semibold text-white">
          <span className="grid size-9 place-items-center rounded-full bg-ok"><span className="spunta"><Icona nome="ok" /></span></span>{a.testo}
        </p>
      )}
    </div>
  );
}
