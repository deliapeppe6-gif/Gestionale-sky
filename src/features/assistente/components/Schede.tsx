"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import { Icona } from "@/components/ui/Icona";
import { eseguiAzione } from "../azioni";
import type { Problema, Proposta } from "../tipi";

/** Un'azione proposta: prima si vede cosa cambia, poi si conferma. */
export function SchedaProposta({ p }: { p: Proposta }) {
  const router = useRouter();
  const [stato, setStato] = useState<"pronta" | "aperta" | "corso" | "fatta">("pronta");
  const [esito, setEsito] = useState<{ fatto: string; errore: string | null } | null>(null);
  async function conferma() {
    setStato("corso");
    const r = await eseguiAzione(p.azione).catch(() => ({ fatto: "", errore: "Connessione assente. Riprova." }));
    setEsito(r);
    setStato(r.errore ? "aperta" : "fatta");
    if (r.fatto) { avvisa(r.fatto); router.refresh(); }
  }
  if (stato === "fatta") return <p className="flex min-h-11 items-center gap-2 font-medium text-ok"><Icona nome="ok" className="size-5" />{esito?.fatto}</p>;
  return (
    <div className="rounded-lg border border-linea bg-carta">
      <button className="flex min-h-11 w-full items-center justify-between gap-3 px-3 text-left font-medium text-azione" aria-expanded={stato !== "pronta"} onClick={() => setStato(stato === "pronta" ? "aperta" : "pronta")} disabled={stato === "corso"}>
        {p.titolo}<Icona nome={stato === "pronta" ? "giu" : "su"} className="size-5" /></button>
      {stato !== "pronta" && (
        <div className="space-y-3 border-t border-linea p-3">
          <ul className="list-disc space-y-1 pl-5 text-sm">{p.dettaglio.map((d, i) => <li key={i}>{d}</li>)}</ul>
          {esito?.errore && <p role="alert" className="text-sm text-errore">{esito.fatto && `${esito.fatto}. `}{esito.errore}</p>}
          <button className="bottone w-full" disabled={stato === "corso"} onClick={() => void conferma()}>{stato === "corso" ? "Un momento" : "Conferma"}</button>
        </div>
      )}
    </div>
  );
}

const COLORE = { alta: "bg-errore", media: "bg-[#c49a3a]", info: "bg-azione" } as const;
const PAROLA = { alta: "Urgente", media: "Da vedere", info: "Utile" } as const;

export function SchedaProblema({ p, chiedi }: { p: Problema; chiedi?: (testo: string) => void }) {
  const [aperto, setAperto] = useState(false);
  return (
    <li className="border-b border-linea last:border-0">
      <button className="flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left" aria-expanded={aperto} onClick={() => setAperto(!aperto)}>
        <span className={`size-2.5 shrink-0 rounded-full ${COLORE[p.gravita]}`}><span className="sr-only">{PAROLA[p.gravita]}</span></span>
        <span className="flex-1 font-medium">{p.titolo}</span><Icona nome={aperto ? "su" : "giu"} className="size-5 text-tenue" /></button>
      {aperto && (
        <div className="space-y-3 px-4 pb-4 pl-9">
          <p className="text-sm">{p.spiegazione}</p>
          {p.righe.length > 0 && <ul className="space-y-1 rounded-lg bg-fondo p-3 text-sm">{p.righe.map((r, i) => <li key={i}>{r}</li>)}</ul>}
          {p.proposte.map((x, i) => <SchedaProposta key={i} p={x} />)}
          <div className="flex flex-wrap gap-x-5">
            {p.link && <Link className="inline-flex min-h-11 items-center font-medium text-azione" href={p.link.href}>{p.link.testo}</Link>}
            {chiedi && <button className="min-h-11 font-medium text-azione" onClick={() => chiedi(`Aiutami con questo: ${p.titolo}. ${p.spiegazione}`)}>Parlane con l&apos;assistente</button>}
          </div>
        </div>
      )}
    </li>
  );
}
