import type { Colonna } from "@/lib/export";

export type Voce = { id: number; area: string; segmento: string; nome: string; punteggio: number; raddoppio: boolean; ordine: number };
export type Inserimento = { voce_id: number; data: string; operatore: string; quantita: number; quantita_ko: number };
export type Giorno = { data: string; mnp: number; no_mnp: number; bundle: number; extra_cinema_sport: number; extra_calcio_uhd: number };
export type Gara = {
  mese: string; consolidata: boolean; giorni_override: number | null; base_proiezione: number;
  target_punti: number; target_sim: number; target_bundle: number; peso_cinema_sport: number; peso_calcio_uhd: number;
};
export type Soglia = { livello: number; punti_min: number };

export const CAMPI_GIORNO = [
  ["mnp", "MNP"], ["no_mnp", "NO MNP"], ["bundle", "Bundle"], ["extra_cinema_sport", "Extra Cinema / Sport"], ["extra_calcio_uhd", "Extra Calcio / UHD"],
] as const;
export type CampoGiorno = (typeof CAMPI_GIORNO)[number][0];

export const valore = (v: Voce) => v.punteggio * (v.raddoppio ? 2 : 1);
const tondo = (n: number) => Math.round(n * 100) / 100;

/** Stessi calcoli della vista v_gara_avanzamento, rifatti qui per aggiornarsi a ogni tocco. */
export function calcola(gara: Gara, voci: Voce[], ins: Inserimento[], giornaliero: Giorno[], giorni: number, soglie: Soglia[]) {
  const perId = new Map(voci.map((v) => [v.id, v]));
  const punti = (i: Inserimento) => { const v = perId.get(i.voce_id); return v ? (i.quantita - i.quantita_ko) * valore(v) : 0; };
  const somma = (rr: Inserimento[]) => tondo(rr.reduce((s, i) => s + punti(i), 0));
  const g = (k: CampoGiorno) => giornaliero.reduce((s, x) => s + x[k], 0);

  const extra = tondo(g("extra_cinema_sport") * gara.peso_cinema_sport + g("extra_calcio_uhd") * gara.peso_calcio_uhd);
  const totale = tondo(somma(ins) + extra);
  const sim = g("mnp") + g("no_mnp");
  const proiezione = (n: number) => (giorni ? Math.round((n / giorni) * gara.base_proiezione * 10) / 10 : null);
  const gruppi = [...new Set(voci.map((v) => `${v.area} ${v.segmento}`))].map((nome) => ({
    nome, punti: somma(ins.filter((i) => { const v = perId.get(i.voce_id); return v && `${v.area} ${v.segmento}` === nome; })),
  }));
  const operatori = [...new Set(ins.map((i) => i.operatore))].map((nome) => ({
    nome: nome || "Senza operatore", punti: somma(ins.filter((i) => i.operatore === nome)),
    pezzi: ins.filter((i) => i.operatore === nome).reduce((s, i) => s + i.quantita - i.quantita_ko, 0),
  })).filter((o) => o.pezzi > 0).sort((a, b) => b.punti - a.punti);

  return {
    totale, extra, sim, mnp: g("mnp"), no_mnp: g("no_mnp"), bundle: g("bundle"), gruppi, operatori,
    proiezionePunti: proiezione(totale), proiezioneSim: proiezione(sim), proiezioneBundle: proiezione(g("bundle")),
    ...scatto(totale, soglie),
  };
}

export function scatto(punti: number, soglie: Soglia[]) {
  const ordinate = [...soglie].sort((a, b) => a.punti_min - b.punti_min);
  const raggiunta = ordinate.filter((s) => s.punti_min <= punti).at(-1) ?? null;
  const prossima = ordinate.find((s) => s.punti_min > punti) ?? null;
  return { raggiunta, prossima, mancano: prossima ? tondo(prossima.punti_min - punti) : 0 };
}

export type RigaGara = { area: string; segmento: string; nome: string; punteggio: number; raddoppio: boolean; quantita: number; ko: number; punti: number };
export const righeGara = (voci: Voce[], ins: Inserimento[]): RigaGara[] => voci.map((v) => {
  const mie = ins.filter((i) => i.voce_id === v.id);
  const quantita = mie.reduce((s, i) => s + i.quantita, 0);
  const ko = mie.reduce((s, i) => s + i.quantita_ko, 0);
  return { ...v, quantita, ko, punti: tondo((quantita - ko) * valore(v)) };
});
export const COLONNE_GARA: Colonna<RigaGara>[] = [
  { titolo: "AREA", valore: (r) => r.area }, { titolo: "SEGMENTO", valore: (r) => r.segmento }, { titolo: "VOCE", valore: (r) => r.nome },
  { titolo: "PUNTEGGIO", valore: (r) => r.punteggio }, { titolo: "RADDOPPIO", valore: (r) => (r.raddoppio ? "SI" : "") },
  { titolo: "QUANTITA", valore: (r) => r.quantita }, { titolo: "KO", valore: (r) => r.ko }, { titolo: "PUNTI", valore: (r) => r.punti },
];
