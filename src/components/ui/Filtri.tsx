"use client";

import { useState } from "react";
import { Icona } from "./Icona";

/** Una riga sola: cerca, poi i filtri solo se servono. Il numero dice quanti sono attivi anche da chiusi. */
export function Filtri({ cerca, scrivi, suggerimento, attivi, togli, destra, children }: {
  cerca: string; scrivi: (v: string) => void; suggerimento: string; attivi: number; togli: () => void; destra?: React.ReactNode; children: React.ReactNode;
}) {
  const [aperti, setAperti] = useState(false);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-48 flex-1"><span className="sr-only">Cerca</span><Icona nome="cerca" className="pointer-events-none absolute left-3 top-1/2 size-5 -translate-y-1/2 text-tenue" />
          <input className="campo pl-10" type="search" placeholder={suggerimento} value={cerca} onChange={(e) => scrivi(e.target.value)} /></label>
        <button className={attivi ? "bottone" : "bottone-chiaro"} aria-expanded={aperti} onClick={() => setAperti(!aperti)}>Filtri{attivi > 0 && ` ${attivi}`}</button>
        {destra}
      </div>
      {aperti && <div className="arriva flex flex-wrap items-end gap-3">{children}{attivi > 0 && <button className="min-h-11 px-2 font-medium text-azione" onClick={togli}>Togli i filtri</button>}</div>}
    </div>
  );
}
