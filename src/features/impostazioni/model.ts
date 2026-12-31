/** Avvisi del controllo automatico che si possono spegnere uno per uno. */
export const AVVISI: Record<string, [string, string]> = {
  chiusure: ["Chiusure mancanti", "Giorni con vendite ma senza chiusura cassa"],
  differenze: ["Differenze di cassa", "Ammanchi ed eccedenze, con la causa più probabile"],
  doppie: ["Vendite doppie", "Stesso numero e importo nello stesso giorno"],
  credito: ["Credito ricariche basso", "Quando il saldo non copre i giorni scelti"],
  resi: ["Resi fermi", "Oltre i giorni di giacenza scelti"],
  scadenze: ["Scadenze superate", "Promemoria non completati"],
  turni: ["Turni scoperti", "Nei prossimi 7 giorni"],
  gara: ["Passo della gara", "Punti al giorno per la prossima soglia"],
  clienti: ["Clienti doppi", "Schede con gli stessi dati"],
};
export const GIORNI = ["Domenica", "Lunedì", "Martedì", "Mercoledì", "Giovedì", "Venerdì", "Sabato"];

export type Negozio = { nome: string; chiuso: number[] };
export const leggiNegozio = (x: unknown): Negozio => {
  const n = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  return { nome: typeof n.nome === "string" && n.nome.trim() ? n.nome.trim().slice(0, 60) : "Sky Corso Mazzini",
    chiuso: Array.isArray(n.chiuso) ? n.chiuso.filter((g): g is number => Number.isInteger(g) && g >= 0 && g <= 6) : [] };
};
export type Conservazione = { mesiClienti: number; giorniRegistro: number };
export const leggiConservazione = (x: unknown): Conservazione => {
  const c = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  const n = (v: unknown, min: number, base: number) => (Number.isInteger(v) && Number(v) >= min ? Number(v) : base);
  return { mesiClienti: n(c.mesiClienti, 6, 24), giorniRegistro: n(c.giorniRegistro, 30, 365) };
};

export type Codice = { codice: string; nome: string; ore: number; lavoro: boolean };
export type Permesso = { chiave: string; titolo: string; concesso: boolean };
export type Parametro = { chiave: string; valore: number; descrizione: string };
