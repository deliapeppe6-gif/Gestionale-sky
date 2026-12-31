/** Stati di un reso e passaggi consentiti. Le stesse regole sono nel database (private.controlla_stato). */
export const STATI = {
  APERTO: { testo: "Aperto", classe: "bg-giallo text-inchiostro" },
  IN_LAVORAZIONE: { testo: "In lavorazione", classe: "bg-azione/20 text-inchiostro" },
  ATTESA_CORRIERE: { testo: "Attesa corriere", classe: "bg-azione/20 text-inchiostro" },
  PRONTO_RITIRO: { testo: "Pronto al ritiro", classe: "bg-ok/20 text-inchiostro" },
  SOSTITUITO: { testo: "Sostituito", classe: "bg-ok/20 text-inchiostro" },
  RIMBORSATO: { testo: "Rimborsato", classe: "bg-ok/20 text-inchiostro" },
  CHIUSO: { testo: "Chiuso", classe: "bg-linea text-inchiostro" },
  ANNULLATO: { testo: "Annullato", classe: "bg-linea text-inchiostro" },
} as const;
export type Stato = keyof typeof STATI;

export const IN_CORSO: Stato[] = ["APERTO", "IN_LAVORAZIONE", "ATTESA_CORRIERE", "PRONTO_RITIRO"];
export const eStato = (v: unknown): v is Stato => typeof v === "string" && Object.prototype.hasOwnProperty.call(STATI, v);

export function prossimi(da: Stato): Stato[] {
  if (IN_CORSO.includes(da)) return (Object.keys(STATI) as Stato[]).filter((s) => s !== da);
  if (da === "SOSTITUITO" || da === "RIMBORSATO") return ["CHIUSO", "APERTO"];
  return ["APERTO"];
}

/** Il passaggio proposto con un tocco solo dall'elenco. */
export const rapido = (da: Stato): Stato | null =>
  da === "APERTO" ? "IN_LAVORAZIONE" : da === "CHIUSO" || da === "ANNULLATO" ? null : "CHIUSO";

export const serveMotivo = (da: Stato, a: Stato) => a === "ANNULLATO" || (a === "APERTO" && !IN_CORSO.includes(da));
