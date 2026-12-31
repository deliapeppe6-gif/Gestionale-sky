"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { MENU, type Ruolo } from "@/config/menu";
import { esci } from "@/app/login/actions";

export function Sidebar({ nome, ruolo }: { nome: string; ruolo: Ruolo }) {
  const percorso = usePathname();
  const [aperto, setAperto] = useState(false);
  return (
    <>
      <header className="flex items-center justify-between bg-inchiostro px-4 py-2 text-white md:hidden print:hidden">
        <span className="font-bold">Sky Corso Mazzini</span>
        <button className="min-h-12 px-3 font-semibold" aria-expanded={aperto} onClick={() => setAperto(!aperto)}>
          {aperto ? "Chiudi" : "Menu"}
        </button>
      </header>
      <aside className={`${aperto ? "flex" : "hidden"} flex-col bg-inchiostro text-white md:fixed md:inset-y-0 md:left-0 md:flex md:w-56 print:hidden`}>
        <p className="hidden px-4 py-5 text-lg font-bold md:block">Sky Corso Mazzini</p>
        <nav className="flex-1 overflow-y-auto">
          {MENU.filter((v) => !v.soloAdmin || ruolo === "admin").map((v) => {
            const attiva = v.href === "/" ? percorso === "/" : percorso.startsWith(v.href);
            return (
              <Link key={v.href} href={v.href} onClick={() => setAperto(false)} aria-current={attiva ? "page" : undefined}
                className={`flex min-h-14 items-center gap-3 px-4 md:min-h-12 ${attiva ? "bg-white/15 font-semibold" : "hover:bg-white/10"}`}>
                <span aria-hidden className="h-6 w-1.5" style={{ background: v.colore }} />
                {v.titolo}
              </Link>
            );
          })}
        </nav>
        <form action={esci} className="border-t border-white/20 p-4">
          <p className="mb-2 text-sm">{nome}, {ruolo}</p>
          <button className="min-h-12 w-full rounded-md border border-white/40 font-semibold">Esci</button>
        </form>
      </aside>
    </>
  );
}
