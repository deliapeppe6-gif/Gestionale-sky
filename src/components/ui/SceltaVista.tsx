"use client";

import type { VistaElenco } from "@/features/preferenze/model";
import { Icona } from "./Icona";

const NOMI: Record<VistaElenco, string> = { elenco: "Elenco", griglia: "Griglia", bacheca: "Bacheca" };

export function SceltaVista({ viste, valore, scegli }: { viste: VistaElenco[]; valore: VistaElenco; scegli: (v: VistaElenco) => void }) {
  return (
    <div role="group" aria-label="Vista" className="flex w-fit rounded-lg border border-linea bg-carta p-1">
      {viste.map((v) => (
        <button key={v} aria-pressed={v === valore} onClick={() => scegli(v)} className={`premi flex min-h-10 items-center gap-2 rounded-md px-3 font-medium ${v === valore ? "bg-azione text-su" : "text-tenue"}`}>
          <Icona nome={v} className="size-5" />{NOMI[v]}</button>
      ))}
    </div>
  );
}
