"use client";

import { useState } from "react";
import { leggiImporto } from "@/features/cassa/model";

/** Modulo breve usato per il carico di credito e per il saldo iniziale del mese. */
export function ImportoForm({ titolo, spiegazione, importo, data, note, salva }: {
  titolo: string; spiegazione: string; importo?: number; data?: string; note?: string;
  salva: (importo: number, data: string, note: string) => void;
}) {
  const [testo, setTesto] = useState(importo === undefined ? "" : String(importo).replace(".", ","));
  const [errore, setErrore] = useState(false);
  return (
    <form className="space-y-4" onSubmit={(e) => {
      e.preventDefault();
      const n = leggiImporto(testo);
      const form = new FormData(e.currentTarget);
      if (n === null) setErrore(true);
      else salva(n, String(form.get("data") ?? ""), String(form.get("note") ?? ""));
    }}>
      <p>{spiegazione}</p>
      <label className="block"><span className="etichetta">{titolo}</span>
        <input className="campo text-right text-xl" inputMode="decimal" autoComplete="off" required value={testo}
          onChange={(e) => { setErrore(false); setTesto(e.target.value); }} /></label>
      {data !== undefined && (
        <>
          <label className="block"><span className="etichetta">Data</span>
            <input className="campo" type="date" name="data" required defaultValue={data} /></label>
          <label className="block"><span className="etichetta">Note</span>
            <input className="campo" name="note" maxLength={500} defaultValue={note} /></label>
        </>
      )}
      {errore && <p role="alert" className="text-errore">Scrivi l&apos;importo come 500 oppure 12,50.</p>}
      <button className="bottone w-full">Salva</button>
    </form>
  );
}
