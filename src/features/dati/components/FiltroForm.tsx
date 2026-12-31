"use client";

import { useState } from "react";
import { fonteDi, OP_PER_TIPO, OPERATORI, PERIODI, type Filtro, type NomeFonte, type Op } from "../catalogo";

const SENZA_VALORE: Op[] = ["presente", "vuoto"];

export function FiltroForm({ fonte, iniziale, applica }:
  { fonte: NomeFonte; iniziale: Filtro | null; applica: (f: Filtro) => void }) {
  const colonne = fonteDi(fonte).colonne;
  const prima = Object.keys(colonne)[0];
  const [f, setF] = useState<Filtro>(iniziale ?? { col: prima, op: OP_PER_TIPO[colonne[prima].tipo][0], val: "" });
  const libero = f.col === "*";
  const col = libero ? null : colonne[f.col];
  const op = f.op;

  const cambiaColonna = (c: string) =>
    setF({ col: c, op: c === "*" ? "contiene" : OP_PER_TIPO[colonne[c].tipo][0], val: "" });

  const scelte: [string, string][] | null =
    op === "periodo" ? Object.entries(PERIODI)
      : col?.tipo === "si_no" ? [["true", "sì"], ["false", "no"]]
        : col?.valori && op !== "contiene" ? col.valori.map((v) => [v, v.replace(/_/g, " ")]) : null;
  const giorni = op === "da_oltre_giorni" || op === "ultimi_giorni";
  const tipo = op === "mese" ? "month" : col?.tipo === "data" && !giorni ? "date" : "text";

  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); applica(f); }}>
      <label className="block"><span className="etichetta">Colonna</span>
        <select className="campo" value={f.col} onChange={(e) => cambiaColonna(e.target.value)}>
          <option value="*">Tutti i testi</option>
          {Object.entries(colonne).map(([k, c]) => <option key={k} value={k}>{c.titolo}</option>)}
        </select></label>
      {col && (
        <label className="block"><span className="etichetta">Condizione</span>
          <select className="campo" value={op} onChange={(e) => setF({ ...f, op: e.target.value as Op, val: "" })}>
            {OP_PER_TIPO[col.tipo].map((o) => <option key={o} value={o}>{OPERATORI[o]}</option>)}
          </select></label>
      )}
      {!SENZA_VALORE.includes(op) && (
        <label className="block"><span className="etichetta">Valore</span>
          {scelte ? (
            <select className="campo" required value={f.val} onChange={(e) => setF({ ...f, val: e.target.value })}>
              <option value="">Scegli</option>
              {scelte.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
            </select>
          ) : (
            <input className="campo" required type={tipo} maxLength={100} autoComplete="off" value={f.val}
              inputMode={giorni ? "numeric" : col?.tipo === "numero" ? "text" : undefined}
              pattern={giorni ? "\\d{1,4}" : col?.tipo === "numero" ? "-?\\d{1,9}([.,]\\d{1,2})?" : undefined}
              title={giorni ? "Un numero di giorni" : col?.tipo === "numero" ? "Un numero, per esempio 12,50" : undefined}
              onChange={(e) => setF({ ...f, val: e.target.value })} />
          )}</label>
      )}
      <button className="bottone w-full">Applica filtro</button>
    </form>
  );
}
