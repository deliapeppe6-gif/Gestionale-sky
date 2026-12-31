"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { esci } from "@/app/login/actions";
import { Icona } from "@/components/ui/Icona";
import { MENU, voceAttiva, type Ruolo, type VoceMenu } from "@/config/menu";

/** Schermo largo: menu a sinistra. Schermo stretto o diviso a metà: barra in basso, a portata di pollice. */
export function Sidebar({ nome, ruolo }: { nome: string; ruolo: Ruolo }) {
  const attiva = voceAttiva(usePathname());
  const [aperto, setAperto] = useState(false);
  const voci = MENU.filter((v) => !v.soloAdmin || ruolo === "admin");

  const voce = (v: VoceMenu) => {
    const su = v.href === attiva.href;
    return (
      <Link key={v.href} href={v.href} onClick={() => setAperto(false)} aria-current={su ? "page" : undefined}
        style={su ? { background: v.href === "/" ? "#ffffff" : v.colore, color: v.href === "/" ? "#14213d" : v.sopra } : undefined}
        className={`premi flex min-h-12 items-center gap-3 rounded-xl px-3 ${su ? "font-bold" : "text-white/85 hover:bg-white/10"}`}>
        <Icona nome={v.icona} />{v.titolo}
      </Link>
    );
  };
  const piede = (
    <form action={esci} className="flex items-center gap-3 border-t border-white/15 p-3">
      <span aria-hidden className="grid size-10 place-items-center rounded-full bg-giallo font-bold uppercase text-inchiostro">{nome.charAt(0)}</span>
      <p className="min-w-0 flex-1 truncate">{nome}<span className="block text-sm text-white/70">{ruolo}</span></p>
      <button className="premi grid size-12 place-items-center rounded-xl hover:bg-white/10" aria-label="Esci"><Icona nome="esci" /></button>
    </form>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col bg-inchiostro text-white md:flex print:hidden">
        <p className="titolo px-5 pb-3 pt-6 text-xl">Sky Corso Mazzini</p>
        <nav className="flex-1 space-y-1 overflow-y-auto px-2">{voci.map(voce)}</nav>
        {piede}
      </aside>

      {aperto && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-inchiostro/60 md:hidden" onClick={() => setAperto(false)}>
          <div className="arriva max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-inchiostro pb-24 text-white" onClick={(e) => e.stopPropagation()}>
            <nav className="grid gap-1 p-3 sm:grid-cols-2">{voci.map(voce)}</nav>
            {piede}
          </div>
        </div>
      )}
      <nav aria-label="Sezioni principali" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-linea bg-white pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {voci.filter((v) => v.breve).map((v) => {
          const su = v.href === attiva.href && !aperto;
          return (
            <Link key={v.href} href={v.href} onClick={() => setAperto(false)} aria-current={su ? "page" : undefined}
              className={`premi flex min-h-16 flex-1 flex-col items-center justify-center text-xs ${su ? "font-bold" : ""}`}>
              <span className="grid h-8 w-14 place-items-center rounded-full transition-colors" style={su ? { background: v.colore, color: v.sopra } : undefined}><Icona nome={v.icona} /></span>{v.breve}
            </Link>
          );
        })}
        <button className="premi flex min-h-16 flex-1 flex-col items-center justify-center text-xs" aria-expanded={aperto} onClick={() => setAperto(!aperto)}>
          <span className={`grid h-8 w-14 place-items-center rounded-full ${aperto ? "bg-inchiostro text-white" : ""}`}><Icona nome={aperto ? "chiudi" : "altro"} /></span>Altro
        </button>
      </nav>
    </>
  );
}
