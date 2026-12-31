"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function SceltaMese({ percorso, mese }: { percorso: string; mese: string }) {
  const router = useRouter();
  const [inCorso, avvia] = useTransition();
  return (
    <label className="print:hidden"><span className="etichetta">Mese{inCorso && ", caricamento"}</span>
      <input className="campo" type="month" key={mese} defaultValue={mese}
        onChange={(e) => { const v = e.target.value; if (v) avvia(() => router.push(`${percorso}?mese=${v}`)); }} /></label>
  );
}
