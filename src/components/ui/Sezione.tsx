"use client";

import { usePathname } from "next/navigation";
import type { CSSProperties } from "react";
import { voceAttiva } from "@/config/menu";
import { Icona } from "./Icona";

/** Dà a ogni pagina i colori della sua sezione: pulsanti, chip e grafici li seguono da soli. */
export function Sezione({ children }: { children: React.ReactNode }) {
  const v = voceAttiva(usePathname());
  return (
    <main style={{ "--sez": v.colore, "--sez-sopra": v.sopra, "--color-azione": v.azione } as CSSProperties}
      className="sfondo min-h-dvh p-4 pb-28 md:ml-60 md:p-6 print:m-0 print:p-0">{children}</main>
  );
}

/** Fascia del titolo, con icona e colore della sezione. `children` va a destra (per esempio il mese). */
export function Titolo({ testo, sotto, children }: { testo: string; sotto?: string; children?: React.ReactNode }) {
  const v = voceAttiva(usePathname());
  return (
    <header className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-(--sez) p-4 text-(--sez-sopra) print:bg-white print:p-0 print:text-inchiostro">
      <span className="grid size-12 place-items-center rounded-2xl bg-white/20 print:hidden"><Icona nome={v.icona} className="size-7" /></span>
      <div className="min-w-48 flex-1">
        <h1 className="titolo text-3xl first-letter:uppercase">{testo}</h1>
        {sotto && <p>{sotto}</p>}
      </div>
      {children}
    </header>
  );
}
