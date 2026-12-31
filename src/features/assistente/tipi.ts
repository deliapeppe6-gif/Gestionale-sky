import type { Piano } from "@/features/dati/catalogo";
import type { Risultato } from "@/features/dati/esegui";
import type { Stato } from "@/features/resi/stati";

/** Tutto ciò che l'assistente può proporre. Niente parte da solo: si esegue solo dopo la conferma di una persona. */
export type Azione =
  | { tipo: "stato_resi"; ids: string[]; stato: Stato; motivo: string }
  | { tipo: "crea_scadenza"; titolo: string; scadenza: string | null; categoria: string; priorita: "ALTA" | "NORMALE" | "BASSA"; note: string }
  | { tipo: "completa_scadenze"; ids: string[] }
  | { tipo: "registra_vendita"; importo: number; metodo: "CONTANTI" | "POS"; operatore: string; data: string; cliente: string; cellulare: string }
  | { tipo: "turni"; voci: { data: string; profile_id: string; codice: string }[] }
  | { tipo: "salva_vista"; nome: string; piano: Piano };
export type Proposta = { titolo: string; dettaglio: string[]; azione: Azione };

export type Problema = {
  id: string; gravita: "alta" | "media" | "info"; titolo: string; spiegazione: string; righe: string[];
  proposte: Proposta[]; link: { testo: string; href: string } | null;
};

export type Evento =
  | { t: "passo"; testo: string }
  | { t: "testo"; testo: string }
  | { t: "tabella"; titolo: string; piano: Piano; risultato: Risultato }
  | { t: "problemi"; problemi: Problema[] }
  | { t: "proposte"; proposte: Proposta[] }
  | { t: "errore"; testo: string }
  | { t: "fine"; domanda: string; risposta: string; mappa: [string, string][] };

export type ConfigAssistente = { attivo: boolean; istruzioni: string; livello: "low" | "medium" | "high"; limite: number };
export const CONFIG_BASE: ConfigAssistente = { attivo: true, istruzioni: "", livello: "medium", limite: 500 };
export const leggiConfig = (x: unknown): ConfigAssistente => {
  const c = (typeof x === "object" && x !== null ? x : {}) as Partial<ConfigAssistente>;
  return {
    attivo: c.attivo !== false, istruzioni: typeof c.istruzioni === "string" ? c.istruzioni.slice(0, 2000) : "",
    livello: c.livello === "low" || c.livello === "high" ? c.livello : "medium",
    limite: Number.isInteger(c.limite) && Number(c.limite) >= 0 ? Number(c.limite) : CONFIG_BASE.limite,
  };
};
