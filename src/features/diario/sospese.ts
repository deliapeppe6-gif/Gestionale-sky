"use client";

import { useSyncExternalStore } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import { salvaRiga } from "./actions";
import type { Bozza } from "./components/VenditaForm";
import type { Valori } from "./model";

/** Vendite non ancora arrivate al server. Restano solo in memoria, mai scritte sull'iPad: contengono dati di clienti.
 *  Ogni vendita ha già il suo id, quindi riprovare non crea doppioni. */
export type Sospesa = { bozza: Bozza; valori: Valori; errore: string; rete: boolean };
export const SENZA_RETE = "Connessione assente.";
let coda: Sospesa[] = [];
const VUOTA: Sospesa[] = [];
const ascolta = new Set<() => void>();
const imposta = (c: Sospesa[]) => { coda = c; ascolta.forEach((f) => f()); };

export const useSospese = () => useSyncExternalStore((f) => { ascolta.add(f); return () => { ascolta.delete(f); }; }, () => coda, () => VUOTA);
export const togliSospesa = (id: string) => imposta(coda.filter((s) => s.bozza.id !== id));

/** Invia una vendita. Vero se è arrivata; se no resta in coda. */
export async function inviaVendita(valori: Valori, bozza: Bozza): Promise<boolean> {
  const errore = await salvaRiga(valori, null, bozza.id).catch(() => SENZA_RETE);
  // "già salvata" vuol dire che il primo invio era arrivato
  if (!errore || errore.startsWith("Questa vendita era già")) { togliSospesa(bozza.id); return true; }
  imposta([...coda.filter((s) => s.bozza.id !== bozza.id), { valori, bozza, errore, rete: errore === SENZA_RETE }]);
  return false;
}

let inCorso = false;
/** Riprova una alla volta, nell'ordine in cui sono state fatte. Alla prima caduta di rete si ferma. */
export async function riprovaSospese() {
  if (inCorso || !coda.length) return;
  inCorso = true;
  let ok = 0;
  for (const s of [...coda]) {
    if (await inviaVendita(s.valori, s.bozza)) ok++;
    else if (coda.find((x) => x.bozza.id === s.bozza.id)?.rete) break;
  }
  inCorso = false;
  if (ok) avvisa(ok === 1 ? "La vendita in attesa è stata salvata" : `${ok} vendite in attesa salvate`);
}
