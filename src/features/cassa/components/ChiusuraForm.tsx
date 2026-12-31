"use client";

import { useState } from "react";
import { atteso, CAMPI, differenza, euro, leggiImporto, SEMAFORO, stato, totale, type Campo, type Chiusura } from "../model";

export type Bozza = Record<Campo | "contante_contato" | "data" | "uscite_note" | "note", string>;

const scrivi = (n: number | null) => (n === null || n === 0 ? "" : String(n).replace(".", ","));

export function bozzaDa(c: Chiusura | null, oggi: string, fondo: number): Bozza {
  return {
    ...(Object.fromEntries(CAMPI.map((k) => [k, scrivi(c ? c[k] : k === "fondo_cassa" ? fondo : 0)])) as Record<Campo, string>),
    data: c?.data ?? oggi,
    // lo zero contato è un valore vero, non un campo vuoto
    contante_contato: c?.contante_contato == null ? "" : String(c.contante_contato).replace(".", ","),
    uscite_note: c?.uscite_note ?? "",
    note: c?.note ?? "",
  };
}

function daBozza(b: Bozza): { chiusura: Chiusura; errati: string[] } {
  const errati: string[] = [];
  const numero = (k: Campo | "contante_contato") => {
    if (!b[k].trim()) return 0;
    const n = leggiImporto(b[k]);
    if (n === null) errati.push(k);
    return n ?? 0;
  };
  const importi = Object.fromEntries(CAMPI.map((k) => [k, numero(k)])) as Record<Campo, number>;
  return {
    chiusura: {
      ...importi,
      data: b.data,
      contante_contato: b.contante_contato.trim() ? numero("contante_contato") : null,
      uscite_note: b.uscite_note.trim() || null,
      note: b.note.trim() || null,
    },
    errati,
  };
}

export function ChiusuraForm({ iniziale, nuova, tolleranza, errore, salva }: {
  iniziale: Bozza; nuova: boolean; tolleranza: number; errore: string | null;
  salva: (c: Chiusura, b: Bozza) => void;
}) {
  const [b, setB] = useState(iniziale);
  const { chiusura, errati } = daBozza(b);
  const diff = differenza(chiusura);
  const semaforo = SEMAFORO[stato(diff, tolleranza)];
  const imposta = (k: keyof Bozza, v: string) => setB((x) => ({ ...x, [k]: v }));

  const importo = (k: Campo | "contante_contato", titolo: string) => (
    <label className="block">
      <span className="etichetta">{titolo}</span>
      <input className={`campo text-right text-xl ${errati.includes(k) ? "border-errore" : ""}`} inputMode="decimal"
        autoComplete="off" placeholder="0" aria-invalid={errati.includes(k)}
        value={b[k]} onChange={(e) => imposta(k, e.target.value)} />
    </label>
  );

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!errati.length) salva(chiusura, b); }}>
      <label className="block"><span className="etichetta">Data</span>
        <input className="campo" type="date" required disabled={!nuova} value={b.data} onChange={(e) => imposta("data", e.target.value)} /></label>

      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 font-bold">Incassi del giorno</legend>
        {importo("contante", "Contanti")}
        {importo("pos", "POS")}
        {importo("findo_rate", "Findo / Rate")}
        <p className="self-end pb-3 text-right">Totale <strong className="text-xl">{euro(totale(chiusura))}</strong></p>
      </fieldset>

      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 font-bold">Cassetto</legend>
        {importo("fondo_cassa", "Fondo iniziale")}
        {importo("uscite", "Uscite")}
        {importo("contanti_versati", "Versati")}
        {importo("contante_contato", "Contati ora")}
        <label className="col-span-2 block"><span className="etichetta">Motivo delle uscite</span>
          <input className="campo" maxLength={300} value={b.uscite_note} onChange={(e) => imposta("uscite_note", e.target.value)} /></label>
      </fieldset>

      <div role="status" className={`rounded-2xl p-4 transition-colors duration-300 ${semaforo.classe}`}>
        <p className="flex justify-between"><span>Attesi nel cassetto</span><strong>{euro(atteso(chiusura))}</strong></p>
        <p className="mt-1 flex justify-between text-2xl font-bold">
          <span key={semaforo.testo} className="spunta inline-block">{semaforo.testo}</span><span>{diff === null ? "" : euro(diff)}</span>
        </p>
      </div>

      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 font-bold">Corrispettivi</legend>
        {importo("incassato_22", "Incassato 22%")}
        {importo("esente_iva", "Esente IVA")}
      </fieldset>

      <label className="block"><span className="etichetta">Nota di turno</span>
        <textarea className="campo py-2" rows={3} maxLength={1000} value={b.note} onChange={(e) => imposta("note", e.target.value)} /></label>

      {errati.length > 0 && <p role="alert" className="text-errore">Scrivi gli importi come 12,50.</p>}
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone min-h-14 w-full text-lg" disabled={errati.length > 0}>Salva chiusura</button>
    </form>
  );
}
