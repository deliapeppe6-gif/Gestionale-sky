"use client";

import { useState } from "react";
import type { Reso } from "../columns";
import { IN_CORSO, prossimi, serveMotivo, STATI, type Stato } from "../stati";

const COLONNE: Stato[] = [...IN_CORSO, "CHIUSO"];

/** Resi per stato: si trascina una scheda, oppure la si tocca e si sceglie dove metterla. */
export function Bacheca({ righe, giorniFermo, apri, passa }: { righe: Reso[]; giorniFermo: number; apri: (r: Reso) => void; passa: (r: Reso, a: Stato) => void }) {
  const [presa, setPresa] = useState<string | null>(null);
  const [sopra, setSopra] = useState<Stato | null>(null);
  const scheda = righe.find((r) => r.id === presa);
  const ammessa = (s: Stato) => Boolean(scheda && prossimi(scheda.stato).includes(s) && !serveMotivo(scheda.stato, s));
  const metti = (s: Stato) => { if (scheda && ammessa(s)) passa(scheda, s); setPresa(null); setSopra(null); };

  return (
    <div className="space-y-2">
      <p className="min-h-6 text-sm text-tenue" role="status">{scheda ? `${scheda.cod_clt}: tocca la colonna dove spostarlo` : "Trascina una scheda, oppure tocca Sposta"}</p>
      <div className="flex gap-3 overflow-x-auto pb-2">
        {COLONNE.map((s) => {
          const mie = righe.filter((r) => r.stato === s);
          return (
            <section key={s} aria-label={STATI[s].testo} onDragOver={(e) => { if (ammessa(s)) { e.preventDefault(); setSopra(s); } }} onDragLeave={() => setSopra(null)} onDrop={(e) => { e.preventDefault(); metti(s); }}
              className={`flex min-h-60 w-64 shrink-0 flex-col rounded-xl border-2 p-2 transition-colors ${sopra === s ? "border-azione bg-azione/12" : ammessa(s) ? "border-dashed border-azione" : "border-linea bg-carta"}`}>
              <h2 className="flex min-h-10 items-center justify-between px-1 font-semibold">{STATI[s].testo}<span className="text-tenue">{mie.length}</span></h2>
              {ammessa(s) && <button className="bottone-chiaro mb-2" onClick={() => metti(s)}>Metti qui</button>}
              <ul className="space-y-2">
                {mie.slice(0, 40).map((r) => (
                  <li key={r.id} data-flip={r.id} draggable onDragStart={(e) => { e.dataTransfer.setData("text/plain", r.id); e.dataTransfer.effectAllowed = "move"; setPresa(r.id); }} onDragEnd={() => { setPresa(null); setSopra(null); }}
                    className={`cursor-grab rounded-lg border bg-fondo ${presa === r.id ? "border-azione opacity-60" : "border-linea"}`}>
                    <button className="block w-full px-3 pt-2 text-left" onClick={() => apri(r)}><strong className="font-semibold">{r.cod_clt}</strong>{r.cliente && `, ${r.cliente}`}
                      <span className="block truncate text-sm text-tenue">{[r.motivo, r.tech_apparato].filter(Boolean).join(", ")}</span></button>
                    <div className="flex items-center justify-between pl-3 text-sm">
                      <span className={r.in_corso && r.giacenza > giorniFermo ? "font-semibold text-errore" : "text-tenue"}>{r.giacenza} giorni</span>
                      <button className="min-h-11 px-3 font-medium text-azione" aria-pressed={presa === r.id} onClick={() => setPresa(presa === r.id ? null : r.id)}>{presa === r.id ? "Lascia" : "Sposta"}</button></div>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </div>
    </div>
  );
}
