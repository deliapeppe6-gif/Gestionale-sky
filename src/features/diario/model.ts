import type { Colonna } from "@/lib/export";
import { giornoValido } from "@/lib/date";

export type Riga = {
  id: string; data: string; operatore: string; tipo: "VENDITA" | "CARICO"; importo: number;
  contanti: number; pos: number; cliente: string | null; cellulare: string | null;
  promo_attiva: string | null; proposta_comm: string | null; esito: "OK" | "KO" | null;
  tag_id: number | null; note: string | null; updated_at: string;
  categoria: string; altro_metodo: "SATISPAY" | "BONIFICO" | null;
};
export type Valori = Omit<Riga, "id" | "updated_at">;
export type Tag = { id: number; valore: string; escludi_cassa: boolean; escludi_saldo: boolean };
export type Opzioni = { operatori: string[]; categorie: string[]; promo: string[]; proposte: string[]; tag: Tag[]; tagli: number[] };

const cent = (n: number) => Math.round(n * 100);

/** Le righe KO non contano mai; quelle con un tag seguono le regole del tag. */
export const contaCassa = (r: Valori, tag: Tag[]) =>
  r.esito !== "KO" && !tag.find((t) => t.id === r.tag_id)?.escludi_cassa;
export const contaSaldo = (r: Valori, tag: Tag[]) =>
  r.esito !== "KO" && !tag.find((t) => t.id === r.tag_id)?.escludi_saldo;

export function totali(righe: Valori[], tag: Tag[], saldoPrecedente: number) {
  const valide = righe.filter((r) => r.tipo === "VENDITA" && contaCassa(r, tag));
  const somma = (rr: Valori[], f: (r: Valori) => number) => rr.reduce((s, r) => s + cent(f(r)), 0) / 100;
  return {
    numero: valide.length,
    venduto: somma(valide, (r) => r.importo),
    contanti: somma(valide, (r) => r.contanti),
    pos: somma(valide, (r) => r.pos),
    altri: somma(valide.filter((r) => r.altro_metodo), (r) => r.importo - r.contanti - r.pos),
    da10: valide.filter((r) => r.importo === 10).length,
    da20: valide.filter((r) => r.importo === 20).length,
    saldo: (cent(saldoPrecedente) - cent(somma(righe.filter((r) => contaSaldo(r, tag)), (r) => r.importo))) / 100,
  };
}

/** Controllo unico dei dati prima del salvataggio, con le stesse regole del database. */
export function valida(v: Valori): { valori: Valori } | { errore: string } {
  const importoOk = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n) && Math.abs(n) < 100_000;
  const testo = (x: unknown, max: number) => (typeof x === "string" && x.trim() ? x.trim().slice(0, max) : null);

  if (!giornoValido(v.data)) return { errore: "Scegli una data valida." };
  const operatore = testo(v.operatore, 60);
  if (!operatore) return { errore: "Scegli l'operatore." };
  if (!importoOk(v.importo) || !importoOk(v.contanti) || !importoOk(v.pos)) return { errore: "Controlla gli importi." };

  if (v.tipo === "CARICO") {
    if (v.importo >= 0) return { errore: "Scrivi l'importo del carico." };
    return { valori: { data: v.data, operatore, tipo: "CARICO", importo: v.importo, contanti: 0, pos: 0, cliente: null, cellulare: null,
      promo_attiva: null, proposta_comm: null, esito: null, tag_id: null, categoria: "RICARICA", altro_metodo: null, note: testo(v.note, 500) } };
  }
  if (v.importo <= 0) return { errore: "Scegli l'importo." };
  if (v.contanti < 0 || v.pos < 0 || cent(v.contanti) + cent(v.pos) > cent(v.importo))
    return { errore: "Contanti e POS insieme superano l'importo." };
  const cellulare = testo(v.cellulare, 30)?.replace(/[\s./-]/g, "") ?? null;
  if (cellulare && !/^\+?\d{6,15}$/.test(cellulare)) return { errore: "Il cellulare deve contenere solo numeri." };

  return { valori: {
    data: v.data, operatore, tipo: "VENDITA", importo: v.importo, contanti: v.contanti, pos: v.pos,
    cliente: testo(v.cliente, 100), cellulare, promo_attiva: testo(v.promo_attiva, 60), proposta_comm: testo(v.proposta_comm, 60),
    esito: v.esito === "OK" || v.esito === "KO" ? v.esito : null,
    categoria: testo(v.categoria, 60) ?? "RICARICA",
    altro_metodo: v.altro_metodo === "SATISPAY" || v.altro_metodo === "BONIFICO" ? v.altro_metodo : null,
    tag_id: Number.isInteger(v.tag_id) ? v.tag_id : null, note: testo(v.note, 500),
  } };
}

/** Ordine e nomi come nel vecchio foglio. */
export const colonneDiario = (tag: Tag[]): Colonna<Riga>[] => [
  { titolo: "DATA", valore: (r) => r.data },
  { titolo: "OPERATORE", valore: (r) => r.operatore },
  { titolo: "IMPORTO", valore: (r) => r.importo },
  { titolo: "PZ", valore: (r) => (r.tipo === "VENDITA" ? 1 : "") },
  { titolo: "CLIENTE", valore: (r) => r.cliente },
  { titolo: "CONTANTI", valore: (r) => r.contanti },
  { titolo: "POS", valore: (r) => r.pos },
  { titolo: "ALTRO PAGAMENTO", valore: (r) => r.altro_metodo },
  { titolo: "CATEGORIA", valore: (r) => (r.tipo === "VENDITA" ? r.categoria : "") },
  { titolo: "PROMO ATTIVA", valore: (r) => r.promo_attiva },
  { titolo: "PROPOSTA COMM", valore: (r) => r.proposta_comm },
  { titolo: "ESITO", valore: (r) => r.esito },
  { titolo: "CELLULARE", valore: (r) => r.cellulare },
  { titolo: "TAG", valore: (r) => tag.find((t) => t.id === r.tag_id)?.valore },
  { titolo: "NOTE", valore: (r) => r.note },
];
