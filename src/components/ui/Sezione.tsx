"use client";

import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { voceAttiva } from "@/config/menu";
import { Icona } from "./Icona";

/** Titolo della pagina con l'icona della sezione. `children` va a destra (per esempio il mese). */
export function Titolo({ testo, sotto, children }: { testo: string; sotto?: string; children?: React.ReactNode }) {
  const v = voceAttiva(usePathname());
  return (
    <header className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-3" style={{ "--sez": v.tinta } as CSSProperties}>
      <span className="grid size-11 place-items-center rounded-lg bg-(--sez)/15 text-(--sez) print:hidden"><Icona nome={v.icona} /></span>
      <div className="min-w-48 flex-1">
        <h1 className="titolo text-2xl first-letter:uppercase">{testo}</h1>
        {sotto && <p className="text-tenue">{sotto}</p>}
      </div>
      {children}
    </header>
  );
}
