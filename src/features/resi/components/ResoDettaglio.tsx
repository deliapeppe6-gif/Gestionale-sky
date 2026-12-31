"use client";

import { useEffect, useState } from "react";
import { dataLunga, dataOra } from "@/lib/date";
import { dettaglioReso, type Dettaglio } from "../actions";
import type { Reso } from "../columns";
import { prossimi, serveMotivo, STATI, type Stato } from "../stati";

export function ResoDettaglio({ riga, admin, cambia, modifica, elimina }: {
  riga: Reso; admin: boolean; cambia: (a: Stato, motivo: string) => void; modifica: () => void; elimina: () => void;
}) {
  const [d, setD] = useState<Dettaglio | null | "errore">(null);
  const [verso, setVerso] = useState<Stato | null>(null);
  const [motivo, setMotivo] = useState("");

  useEffect(() => {
    let vivo = true;
    dettaglioReso(riga.id, riga.cliente_id).then((x) => vivo && setD(x ?? "errore")).catch(() => vivo && setD("errore"));
    return () => { vivo = false; };
  }, [riga.id, riga.cliente_id, riga.stato]);

  const campi: [string, string | null][] = [
    ["Data", dataLunga(riga.data)], ["Giorni", String(riga.giacenza)], ["Cliente", riga.cliente], ["Telefono", riga.telefono],
    ["Codice fiscale o P. IVA", riga.cod_fiscale], ["Motivo", riga.motivo], ["Lavorazione", riga.lavorazione],
    ["Apparato", riga.tech_apparato], ["Seriale o IMEI", riga.seriale], ["Motivo disdetta", riga.motivo_disdetta],
    ["Motivo sostituzione", riga.motivo_sostituzione], ["Scadenza", riga.scadenza && dataLunga(riga.scadenza)],
    ["Inserito da", riga.operatore], ["Note", riga.note],
  ];

  return (
    <div className="space-y-5">
      <p><span className={`rounded-full px-4 py-2 font-semibold ${STATI[riga.stato].classe}`}>{STATI[riga.stato].testo}</span></p>

      {d !== null && d !== "errore" && d.doppioni.length > 0 && (
        <p role="alert" className="rounded-2xl bg-giallo p-3">
          Possibile cliente doppio: stessi dati di {d.doppioni.map((x) => [x.cod_clt, x.nome].filter(Boolean).join(" ")).join(", ")}.
          Un admin può unire le schede da Clienti.
        </p>
      )}

      <section>
        <h3 className="mb-2 font-bold">Passa a</h3>
        <div className="flex flex-wrap gap-2">
          {prossimi(riga.stato).map((s) => (
            <button key={s} className={verso === s ? "bottone" : "bottone-chiaro"}
              onClick={() => (serveMotivo(riga.stato, s) ? setVerso(s) : cambia(s, ""))}>{s === "APERTO" && !riga.in_corso ? "Riapri" : STATI[s].testo}</button>
          ))}
        </div>
        {verso && (
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); cambia(verso, motivo); }}>
            <label className="block"><span className="etichetta">Motivo</span>
              <input className="campo" required maxLength={300} autoFocus value={motivo} onChange={(e) => setMotivo(e.target.value)} /></label>
            <button className="bottone w-full">Conferma</button>
          </form>
        )}
      </section>

      <dl className="pannello divide-y divide-linea">
        {campi.filter(([, v]) => v).map(([k, v]) => (
          <div key={k} className="flex justify-between gap-4 px-3 py-2"><dt>{k}</dt><dd className="text-right font-semibold">{v}</dd></div>
        ))}
      </dl>

      <section>
        <h3 className="mb-2 font-bold">Cronologia</h3>
        {d === null && <div className="h-20 bg-white motion-safe:animate-pulse" />}
        {d === "errore" && <p className="text-errore">Cronologia non disponibile. Chiudi e riapri il dettaglio.</p>}
        {d !== null && d !== "errore" && (d.eventi.length === 0 ? <p>Nessun passaggio registrato.</p> : (
          <ol className="space-y-2 border-l-4 border-linea pl-3">
            {d.eventi.map((e) => (
              <li key={e.quando + e.a}>
                <strong>{STATI[e.a]?.testo ?? e.a}</strong>, {dataOra(e.quando)}{e.autore && `, ${e.autore}`}
                {e.motivo && <span className="block text-sm">{e.motivo}</span>}
              </li>
            ))}
          </ol>
        ))}
      </section>

      {d !== null && d !== "errore" && d.altri.length > 0 && (
        <section>
          <h3 className="mb-2 font-bold">Altri resi dello stesso cliente</h3>
          <ul className="pannello divide-y divide-linea">
            {d.altri.map((a) => <li key={a.id} className="px-3 py-2">{dataLunga(a.data)}, {a.motivo}, {STATI[a.stato]?.testo}</li>)}
          </ul>
        </section>
      )}

      <div className="flex gap-3">
        <button className="bottone-chiaro flex-1" onClick={modifica}>Modifica dati</button>
        {admin && <button className="min-h-12 px-4 font-semibold text-errore" onClick={elimina}>Elimina</button>}
      </div>
    </div>
  );
}
