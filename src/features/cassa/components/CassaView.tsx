"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useOptimistic, useState, useTransition } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import { Vuoto } from "@/components/ui/Vuoto";
import { Drawer } from "@/components/ui/Drawer";
import { usaPermesso } from "@/features/preferenze/Contesto";
import { Icona } from "@/components/ui/Icona";
import { Numero } from "@/components/ui/Numero";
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
  const puoModificare = usaPermesso("cassa_modifica");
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
      } else avvisa("Chiusura salvata");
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
      <div className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 ${fatta ? "bg-carta" : "bg-giallo"}`}>
        <p className="font-bold">{fatta ? "Chiusura di oggi inserita" : "Manca la chiusura di oggi"}</p>
        {rigaDiOggi && <button className="bottone-chiaro" onClick={() => apri(rigaDiOggi)}>Apri</button>}
      </div>

      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-linea lg:grid-cols-4">
        {([
          ["Totale mese", somma(totale)], ["Contanti", somma((r) => r.contante)], ["POS", somma((r) => r.pos)],
          ["Findo / Rate", somma((r) => r.findo_rate)], ["Uscite", somma((r) => r.uscite)],
          ["Versati", somma((r) => r.contanti_versati)], ["Differenze", somma((r) => differenza(r) ?? 0)],
          ["Corrispettivi", somma((r) => r.incassato_22 + r.esente_iva)],
        ] as const).map(([k, v]) => (
          <div key={k} className="bg-carta p-3">
            <dt className="text-sm">{k}</dt><dd className="text-xl font-bold"><Numero valore={v} tipo="euro" /></dd>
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
        <Vuoto icona="cassa" titolo="Nessuna chiusura qui" testo="Cambia mese o togli i filtri. A fine giornata tocca Nuova chiusura." />
      ) : (
        <ul className="divide-y divide-linea pannello">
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
                <span className={`rounded-md px-2 py-0.5 text-sm font-medium ${s.classe}`}>
                  {s.testo}{diff ? ` ${euro(diff)}` : ""}
                </span>
                <strong className="w-28 text-right text-lg">{euro(totale(r))}</strong>
                {admin && <button className="min-h-12 px-2 font-semibold text-errore" onClick={() => elimina(r)}>Elimina</button>}
              </li>
            );
          })}
        </ul>
      )}

      {puoModificare && <div className="pointer-events-none fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 flex justify-end p-4 md:bottom-0 md:p-6 print:hidden">
        <button className="bottone pointer-events-auto min-h-13 rounded-xl px-6 text-base ring-4 ring-fondo" onClick={() => apri(fatta && rigaDiOggi ? rigaDiOggi : null)}>
          <Icona nome="cassa" />{rigaDiOggi ? "Modifica la chiusura di oggi" : "Nuova chiusura"}
        </button>
      </div>}

      {aperta && (
        <Drawer titolo={aperta.nuova ? "Nuova chiusura" : "Modifica chiusura"} chiudi={() => setAperta(null)}>
          <ChiusuraForm key={aperta.tentativo} iniziale={aperta.bozza} nuova={aperta.nuova}
            tolleranza={tolleranza} errore={errore} salva={salva} />
        </Drawer>
      )}
    </div>
  );
}
