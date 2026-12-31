"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type CSSProperties } from "react";
import { esci } from "@/app/login/actions";
import { Icona } from "@/components/ui/Icona";
import { MENU, voceAttiva, type VoceMenu } from "@/config/menu";
import { usaApp } from "@/features/preferenze/Contesto";

/** Schermo largo: menu a sinistra. Schermo stretto o diviso a metà: barra in basso con le voci scelte in Impostazioni. */
export function Sidebar({ negozio }: { negozio: string }) {
  const percorso = usePathname();
  // la voce toccata si accende subito, senza aspettare la pagina
  const [verso, setVerso] = useState<{ da: string; a: string } | null>(null);
  const attiva = voceAttiva(verso?.da === percorso ? verso.a : percorso);
  const { utente, pref } = usaApp();
  const [aperto, setAperto] = useState(false);
  const voci = MENU.filter((v) => !v.soloAdmin || utente.ruolo === "admin");
  const gruppi = [...new Set(voci.map((v) => v.gruppo))];

  const voce = (v: VoceMenu) => {
    const su = v.href === attiva.href;
    return (
      <Link key={v.href} href={v.href} onClick={() => { setAperto(false); setVerso({ da: percorso, a: v.href }); }} aria-current={su ? "page" : undefined} style={{ "--sez": v.tinta } as CSSProperties}
        className={`premi flex min-h-11 items-center gap-3 rounded-lg px-3 ${su ? "bg-(--sez)/15 font-semibold" : "hover:bg-fondo"}`}>
        <span className="text-(--sez)"><Icona nome={v.icona} className="size-5" /></span>{v.titolo}
      </Link>
    );
  };
  const piede = (
    <form action={esci} className="flex items-center gap-3 border-t border-linea p-3">
      <span aria-hidden className="grid size-9 place-items-center rounded-full bg-azione font-semibold uppercase text-su">{utente.nome.charAt(0)}</span>
      <p className="min-w-0 flex-1 truncate leading-tight">{utente.nome}<span className="block text-sm text-tenue">{utente.ruolo}</span></p>
      <button className="premi grid size-11 place-items-center rounded-lg text-tenue hover:bg-fondo" aria-label="Esci"><Icona nome="esci" className="size-5" /></button>
    </form>
  );
  const elenco = gruppi.map((g) => <div key={g} className="mb-3"><p className="px-3 pb-1 text-sm text-tenue">{g}</p>{voci.filter((v) => v.gruppo === g).map(voce)}</div>);

  return (
    <>
      <aside className="fixed inset-y-0 left-0 hidden w-60 flex-col border-r border-linea bg-carta md:flex print:hidden">
        <p className="titolo truncate px-5 pb-4 pt-5 text-lg">{negozio}</p>
        <nav className="flex-1 overflow-y-auto px-2">{elenco}</nav>
        {piede}
      </aside>

      {aperto && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-notte/50 md:hidden" onClick={() => setAperto(false)}>
          <div className="arriva max-h-[85dvh] overflow-y-auto rounded-t-2xl bg-carta pb-20" onClick={(e) => e.stopPropagation()}>
            <nav className="grid grid-cols-2 gap-x-3 p-3">{elenco}</nav>{piede}
          </div>
        </div>
      )}
      <nav aria-label="Sezioni principali" className="fixed inset-x-0 bottom-0 z-40 flex border-t border-linea bg-carta pb-[env(safe-area-inset-bottom)] md:hidden print:hidden">
        {pref.barra.flatMap((h) => voci.find((v) => v.href === h) ?? []).map((v) => {
          const su = v.href === attiva.href && !aperto;
          return (
            <Link key={v.href} href={v.href} onClick={() => { setAperto(false); setVerso({ da: percorso, a: v.href }); }} aria-current={su ? "page" : undefined}
              className={`flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 text-xs ${su ? "font-semibold text-azione" : "text-tenue"}`}><Icona nome={v.icona} />{v.breve}</Link>
          );
        })}
        <button className="flex min-h-15 flex-1 flex-col items-center justify-center gap-0.5 text-xs text-tenue" aria-expanded={aperto} onClick={() => setAperto(!aperto)}>
          <Icona nome={aperto ? "chiudi" : "altro"} />Altro</button>
      </nav>
    </>
  );
}
