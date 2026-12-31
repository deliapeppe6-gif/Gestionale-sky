"use client";

import Link from "next/link";
import { Icona } from "@/components/ui/Icona";
import { usaApp, usaPermesso } from "./Contesto";
import { PASSI } from "./model";

type Passo = (typeof PASSI)[number];
const TESTI: Record<Passo, [string, string]> = {
  vendita: ["Fai una vendita di prova", "Meno di un minuto, non salva niente"],
  cerca: ["Trova qualsiasi cosa", "Un cliente, un seriale, una pagina"],
  assistente: ["Chiedi cosa non va", "L'assistente controlla il negozio"],
  aspetto: ["Rendilo tuo", "Tema, colori e grandezza del testo"],
};

/** Quattro cose da provare al primo ingresso. Sparisce da sola quando sono fatte. */
export function PrimiPassi() {
  const { pref, cambia, utente } = usaApp();
  const puoChiedere = usaPermesso("assistente");
  const passi = PASSI.filter((p) => p !== "assistente" || puoChiedere);
  const fatti = passi.filter((p) => pref.guida.includes(p)).length;
  if (pref.guida.includes("chiusa") || fatti === passi.length) return null;
  const fatto = (p: Passo) => { if (!pref.guida.includes(p)) cambia({ guida: [...pref.guida, p] }); };

  return (
    <section aria-label="Primi passi" className="pannello mb-4">
      <header className="flex items-center justify-between gap-3 px-5 pt-3"><h2 className="titolo text-lg">{fatti ? `Primi passi, ${fatti} di ${passi.length}` : `Benvenuto, ${utente.nome}. Inizia da qui`}</h2>
        <button className="min-h-11 font-medium text-azione" onClick={() => cambia({ guida: [...pref.guida, "chiusa"] })}>Nascondi</button></header>
      <ol className="grid gap-x-6 px-5 pb-3 @2xl:grid-cols-2">{passi.map((p) => {
        const ok = pref.guida.includes(p);
        const corpo = <><span className={`grid size-7 shrink-0 place-items-center rounded-full ${ok ? "bg-ok text-su" : "border-2 border-linea"}`}>{ok && <Icona nome="ok" className="size-4" />}</span>
          <span><span className={`block font-medium ${ok ? "text-tenue" : ""}`}>{TESTI[p][0]}</span><span className="block text-sm text-tenue">{TESTI[p][1]}</span></span></>;
        const classe = "premi flex min-h-14 w-full items-center gap-3 text-left";
        return <li key={p}>{p === "vendita" ? <Link href="/diario?prova=1" className={classe}>{corpo}</Link>
          : p === "aspetto" ? <Link href="/impostazioni?s=aspetto" className={classe} onClick={() => fatto(p)}>{corpo}</Link>
            : <button className={classe} onClick={() => { fatto(p); window.dispatchEvent(p === "cerca" ? new Event("cerca") : new CustomEvent("assistente", { detail: "Cosa devo sistemare oggi?" })); }}>{corpo}</button>}</li>;
      })}</ol>
    </section>
  );
}
