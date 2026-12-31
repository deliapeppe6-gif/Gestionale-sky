"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useOptimistic, useState, useTransition } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { dataLunga } from "@/lib/date";
import { eliminaChiusura, salvaChiusura } from "../actions";
import { differenza, euro, SEMAFORO, stato, totale, type Chiusura } from "../model";
import { bozzaDa, ChiusuraForm, type Bozza } from "./ChiusuraForm";

type Azione = { salva: Chiusura } | { elimina: string };
type Aperta = { bozza: Bozza; nuova: boolean; tentativo: number };

export function CassaView({ righe, mese, oggi, tolleranza, fondoProposto, oggiFatta, admin }: {
  righe: Chiusura[]; mese: string; oggi: string; tolleranza: number;
  fondoProposto: number; oggiFatta: boolean; admin: boolean;
}) {
  const router = useRouter();
  const [inCorso, avvia] = useTransition();
  // se l'azione fallisce, a fine transizione React torna da solo alle righe del server
  const [viste, ottimista] = useOptimistic(righe, (attuali: Chiusura[], a: Azione) => {
    const giorno = "salva" in a ? a.salva.data : a.elimina;
    const resto = attuali.filter((r) => r.data !== giorno);
    return "salva" in a ? [...resto, a.salva].sort((x, y) => y.data.localeCompare(x.data)) : resto;
  });
  const [aperta, setAperta] = useState<Aperta | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const [soloDifferenze, setSoloDifferenze] = useState(false);
  const [cerca, setCerca] = useState("");
  const testo = useDeferredValue(cerca).trim().toLowerCase();

  const visibili = viste.filter((r) => {
    const s = stato(differenza(r), tolleranza);
    return (!soloDifferenze || s === "ammanco" || s === "eccedenza") &&
      (!testo || `${r.note ?? ""} ${r.uscite_note ?? ""}`.toLowerCase().includes(testo));
  });
  const somma = (f: (r: Chiusura) => number) => viste.reduce((s, r) => s + Math.round(f(r) * 100), 0) / 100;

  function apri(r: Chiusura | null) {
    setErrore(null);
    setAperta({ bozza: bozzaDa(r, oggi, fondoProposto), nuova: !r, tentativo: 0 });
  }

  function salva(c: Chiusura, bozza: Bozza) {
    if (!aperta) return;
    const { nuova, tentativo } = aperta;
    setAperta(null);
    setErrore(null);
    avvia(async () => {
      if (c.data.startsWith(mese)) ottimista({ salva: c });
      const e = await salvaChiusura(c, nuova).catch(() => "Salvataggio non riuscito: connessione assente.");
      if (e) {
        // si riapre con quello che era stato scritto
        setErrore(e);
        setAperta({ bozza, nuova, tentativo: tentativo + 1 });
      }
    });
  }

  function elimina(r: Chiusura) {
    if (!confirm(`Eliminare la chiusura di ${dataLunga(r.data)}? Non si può annullare.`)) return;
    setErrore(null);
    avvia(async () => {
      ottimista({ elimina: r.data });
      setErrore(await eliminaChiusura(r.data).catch(() => "Eliminazione non riuscita: connessione assente."));
    });
  }

  const rigaDiOggi = viste.find((r) => r.data === oggi);
  const fatta = oggiFatta || Boolean(rigaDiOggi);

  return (
    <div className="space-y-4 pb-24">
      <div className={`flex flex-wrap items-center justify-between gap-3 p-4 ${fatta ? "bg-white" : "bg-giallo"}`}>
        <p className="font-bold">{fatta ? "Chiusura di oggi inserita" : "Manca la chiusura di oggi"}</p>
        {rigaDiOggi && <button className="bottone-chiaro" onClick={() => apri(rigaDiOggi)}>Apri</button>}
      </div>

      <dl className="grid grid-cols-2 gap-px bg-linea lg:grid-cols-4">
        {([
          ["Totale mese", somma(totale)], ["Contanti", somma((r) => r.contante)], ["POS", somma((r) => r.pos)],
          ["Findo / Rate", somma((r) => r.findo_rate)], ["Uscite", somma((r) => r.uscite)],
          ["Versati", somma((r) => r.contanti_versati)], ["Differenze", somma((r) => differenza(r) ?? 0)],
          ["Corrispettivi", somma((r) => r.incassato_22 + r.esente_iva)],
        ] as const).map(([k, v]) => (
          <div key={k} className="bg-white p-3">
            <dt className="text-sm">{k}</dt><dd className="text-xl font-bold">{euro(v)}</dd>
          </div>
        ))}
      </dl>

      <div className="flex flex-wrap items-end gap-3">
        <label><span className="etichetta">Mese</span>
          <input className="campo" type="month" defaultValue={mese}
            onChange={(e) => e.target.value && avvia(() => router.push(`/cassa?mese=${e.target.value}`, { scroll: false }))} /></label>
        <button className={soloDifferenze ? "bottone" : "bottone-chiaro"} aria-pressed={soloDifferenze}
          onClick={() => setSoloDifferenze(!soloDifferenze)}>Solo differenze</button>
        <label className="min-w-40 flex-1"><span className="etichetta">Cerca nelle note</span>
          <input className="campo" type="search" value={cerca} onChange={(e) => setCerca(e.target.value)} /></label>
        <a className="bottone-chiaro" href={`/cassa/export?mese=${mese}`} download>Esporta CSV</a>
      </div>

      {errore && !aperta && <p role="alert" className="text-errore">{errore}</p>}
      <p role="status" className="h-5 text-sm">{inCorso ? "Aggiornamento in corso" : ""}</p>

      {visibili.length === 0 ? (
        <p className="bg-white p-6">Nessuna chiusura con questi filtri.</p>
      ) : (
        <ul className="divide-y divide-linea border border-linea bg-white">
          {visibili.map((r) => {
            const diff = differenza(r);
            const s = SEMAFORO[stato(diff, tolleranza)];
            return (
              <li key={r.data} className="flex flex-wrap items-center gap-3 px-3 py-2">
                <button className="min-h-14 flex-1 text-left" onClick={() => apri(r)}>
                  <span className="block font-bold first-letter:uppercase">{dataLunga(r.data)}</span>
                  <span className="block text-sm">Contanti {euro(r.contante)}, POS {euro(r.pos)}</span>
                  {r.note && <span className="block max-w-md truncate text-sm">{r.note}</span>}
                </button>
                <span className={`rounded px-2 py-1 text-sm font-semibold ${s.classe}`}>
                  {s.testo}{diff ? ` ${euro(diff)}` : ""}
                </span>
                <strong className="w-28 text-right text-lg">{euro(totale(r))}</strong>
                {admin && <button className="min-h-12 px-2 font-semibold text-errore" onClick={() => elimina(r)}>Elimina</button>}
              </li>
            );
          })}
        </ul>
      )}

      <div className="fixed inset-x-0 bottom-0 border-t border-linea bg-white p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] md:left-56">
        <button className="bottone min-h-14 w-full text-lg" onClick={() => apri(fatta && rigaDiOggi ? rigaDiOggi : null)}>
          {rigaDiOggi ? "Modifica la chiusura di oggi" : "Nuova chiusura"}
        </button>
      </div>

      {aperta && (
        <Drawer titolo={aperta.nuova ? "Nuova chiusura" : "Modifica chiusura"} chiudi={() => setAperta(null)}>
          <ChiusuraForm key={aperta.tentativo} iniziale={aperta.bozza} nuova={aperta.nuova}
            tolleranza={tolleranza} errore={errore} salva={salva} />
        </Drawer>
      )}
    </div>
  );
}
