"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Avvisi } from "@/components/ui/Avvisi";
import { Icona } from "@/components/ui/Icona";
import { Offline } from "@/components/ui/Offline";
import { Pannello } from "@/features/assistente/components/Pannello";
import { Cerca } from "@/features/cerca/components/Cerca";
import { Sospese } from "@/features/diario/components/Sospese";
import { usaPermesso } from "@/features/preferenze/Contesto";
import { Sidebar } from "./Sidebar";

/** Cornice di ogni pagina: menu, ricerca (Cmd+K) e assistente (Cmd+J). */
export function Guscio({ negozio, children }: { negozio: string; children: React.ReactNode }) {
  const router = useRouter();
  const [cerca, setCerca] = useState(false);
  const [assistente, setAssistente] = useState(false);
  const [domanda, setDomanda] = useState<string | null>(null);
  const puoChiedere = usaPermesso("assistente");
  const chiedi = useCallback((testo: string) => { setDomanda(testo); setAssistente(true); }, []);
  const consuma = useCallback(() => setDomanda(null), []);

  useEffect(() => {
    const tasti = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      if (e.key.toLowerCase() === "k") { e.preventDefault(); setCerca((x) => !x); }
      if (e.key.toLowerCase() === "j" && puoChiedere) { e.preventDefault(); setAssistente((x) => !x); }
    };
    // qualunque pagina può aprire l'assistente con una domanda già scritta
    const apri = (e: Event) => puoChiedere && chiedi((e as CustomEvent<string>).detail);
    window.addEventListener("keydown", tasti);
    const apriCerca = () => setCerca(true);
    window.addEventListener("assistente", apri);
    window.addEventListener("cerca", apriCerca);
    return () => { window.removeEventListener("keydown", tasti); window.removeEventListener("assistente", apri); window.removeEventListener("cerca", apriCerca); };
  }, [chiedi, puoChiedere]);

  // iPad ripreso in mano dopo un po': dati freschi senza dover ricaricare
  useEffect(() => {
    let via = 0;
    const guarda = () => { if (document.visibilityState === "hidden") via = Date.now(); else if (via && Date.now() - via > 60_000) router.refresh(); };
    document.addEventListener("visibilitychange", guarda);
    return () => document.removeEventListener("visibilitychange", guarda);
  }, [router]);

  return (
    <>
      <Sidebar negozio={negozio} />
      <main className={`min-h-dvh p-4 pb-32 transition-[margin] duration-200 md:ml-60 md:p-6 md:pb-24 print:m-0 print:p-0 ${assistente ? "lg:mr-104" : ""}`}>
        <Offline />
        <Sospese />
        <div className="mb-5 flex gap-2 print:hidden">
          <button className="campo flex items-center gap-3 text-left text-tenue" onClick={() => setCerca(true)}><Icona nome="cerca" className="size-5" /><span className="flex-1 truncate">Cerca o fai qualcosa</span><kbd className="hidden text-sm lg:inline">⌘K</kbd></button>
          {puoChiedere && <button className={assistente ? "bottone" : "bottone-chiaro"} aria-pressed={assistente} onClick={() => setAssistente(!assistente)}><Icona nome="assistente" className="size-5" />Assistente</button>}
        </div>
        {children}
      </main>
      {assistente && <Pannello chiudi={() => setAssistente(false)} iniziale={domanda} consumaIniziale={consuma} />}
      {cerca && <Cerca chiudi={() => setCerca(false)} chiedi={chiedi} />}
      <Avvisi />
    </>
  );
}
