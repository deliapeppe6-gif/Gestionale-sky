export type VoceCheck = { id: number; tipo: "APERTURA" | "TURNO" | "CHIUSURA"; titolo: string; ordine: number; attivo: boolean };
export type Spunta = { voce_id: number; fatto_il: string; autore: string };
export type Scadenza = {
  id: string; categoria: string; titolo: string; scadenza: string | null; fatto_il: string | null; priorita: "ALTA" | "NORMALE" | "BASSA";
  assegnato_a: string | null; ricorrenza: string | null; note: string | null; link: string | null; updated_at: string;
};
export const TIPI = [["APERTURA", "Apertura"], ["TURNO", "Durante il turno"], ["CHIUSURA", "Chiusura"]] as const;
export const CATEGORIE = ["FATTURA", "CONSEGNA", "CONFERMA", "FISCALE", "FORNITORE", "COMMERCIALE", "ALTRO"];
export const RICORRENZE = ["SETTIMANALE", "MENSILE", "TRIMESTRALE", "ANNUALE"];
export const minuscolo = (t: string) => t.charAt(0) + t.slice(1).toLowerCase();

export const situazione = (s: Scadenza, oggi: string, limite: string) =>
  s.fatto_il ? "fatte" : !s.scadenza ? "altre" : s.scadenza < oggi ? "scadute" : s.scadenza <= limite ? "vicine" : "altre";

const PESO = { ALTA: 0, NORMALE: 1, BASSA: 2 };
export const ordina = (a: Scadenza, b: Scadenza) =>
  Number(Boolean(a.fatto_il)) - Number(Boolean(b.fatto_il)) || (a.scadenza ?? "9999").localeCompare(b.scadenza ?? "9999") || PESO[a.priorita] - PESO[b.priorita];
