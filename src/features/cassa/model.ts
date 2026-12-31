import type { Colonna } from "@/lib/export";

export const CAMPI = [
  "fondo_cassa", "contante", "pos", "findo_rate", "uscite", "contanti_versati", "incassato_22", "esente_iva",
] as const;
export type Campo = (typeof CAMPI)[number];

export type Chiusura = Record<Campo, number> & {
  data: string;
  contante_contato: number | null;
  uscite_note: string | null;
  note: string | null;
};

/** Accetta "12,50", "12.50" e "1.234,50". Restituisce null se non è un importo. */
export function leggiImporto(testo: string): number | null {
  let t = testo.trim().replace(/\s|€/g, "");
  if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
  return /^\d{1,7}(\.\d{1,2})?$/.test(t) ? Number(t) : null;
}

const cent = (n: number) => Math.round(n * 100);

export const totale = (c: Pick<Chiusura, "contante" | "pos">) => (cent(c.contante) + cent(c.pos)) / 100;

export const atteso = (c: Pick<Chiusura, "fondo_cassa" | "contante" | "uscite" | "contanti_versati">) =>
  (cent(c.fondo_cassa) + cent(c.contante) - cent(c.uscite) - cent(c.contanti_versati)) / 100;

export const differenza = (c: Chiusura) =>
  c.contante_contato === null ? null : (cent(c.contante_contato) - cent(atteso(c))) / 100;

export type Stato = "da-contare" | "quadrata" | "ammanco" | "eccedenza";

export function stato(diff: number | null, tolleranza: number): Stato {
  if (diff === null) return "da-contare";
  if (Math.abs(diff) <= tolleranza) return "quadrata";
  return diff < 0 ? "ammanco" : "eccedenza";
}

export const SEMAFORO: Record<Stato, { testo: string; classe: string }> = {
  "da-contare": { testo: "Da contare", classe: "bg-linea text-inchiostro" },
  quadrata: { testo: "Quadrata", classe: "bg-ok/20 text-inchiostro" },
  ammanco: { testo: "Ammanco", classe: "bg-errore text-su" },
  eccedenza: { testo: "Eccedenza", classe: "bg-giallo text-inchiostro" },
};

export const euro = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

export const COLONNE_CASSA: Colonna<Chiusura>[] = [
  { titolo: "DATA", valore: (c) => c.data },
  { titolo: "TOT", valore: totale },
  { titolo: "CONTANTE", valore: (c) => c.contante },
  { titolo: "POS", valore: (c) => c.pos },
  { titolo: "FINDO/RATE", valore: (c) => c.findo_rate },
  { titolo: "FONDO", valore: (c) => c.fondo_cassa },
  { titolo: "USCITE", valore: (c) => c.uscite },
  { titolo: "MOTIVO USCITE", valore: (c) => c.uscite_note },
  { titolo: "CONTANTI VERSATI", valore: (c) => c.contanti_versati },
  { titolo: "CONTATO", valore: (c) => c.contante_contato },
  { titolo: "DIFFERENZA", valore: differenza },
  { titolo: "INCASSATO 22%", valore: (c) => c.incassato_22 },
  { titolo: "ESENTE IVA", valore: (c) => c.esente_iva },
  { titolo: "NOTE", valore: (c) => c.note },
];
