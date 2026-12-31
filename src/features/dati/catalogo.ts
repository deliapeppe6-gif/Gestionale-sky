import { giornoValido, limitiMese, meseValido } from "@/lib/date";
import type { Ruolo } from "@/config/menu";

/** Allowlist di "Chiedi ai dati": ciò che non è scritto qui non si può interrogare.
 *  Per rendere disponibile una colonna basta aggiungerla alla sua fonte. */
export type Tipo = "testo" | "numero" | "data" | "si_no";
export type Col = { titolo: string; tipo: Tipo; valori?: string[] };
type Fonte = { titolo: string; vista: string; soloAdmin?: boolean; ordine: string; colonne: Record<string, Col> };

const t = (titolo: string, valori?: string[]): Col => ({ titolo, tipo: "testo", valori });
const n = (titolo: string): Col => ({ titolo, tipo: "numero" });
const d = (titolo: string): Col => ({ titolo, tipo: "data" });

export const CATALOGO = {
  clienti: {
    titolo: "Clienti", vista: "q_clienti", ordine: "data",
    colonne: {
      cod_clt: t("Codice cliente"), nome: t("Nome"), tipo: t("Tipo", ["PRIVATO", "AZIENDA"]),
      cod_fiscale: t("Codice fiscale"), partita_iva: t("Partita IVA"), telefono: t("Telefono"), email: t("Email"),
      resi: n("Resi"), vendite: n("Vendite"), duplicato: { titolo: "Possibile duplicato", tipo: "si_no" },
      data: d("Inserito il"), note: t("Note"),
    },
  },
  resi: {
    titolo: "Resi / SOST", vista: "q_resi", ordine: "data",
    colonne: {
      data: d("Data"), cod_clt: t("Codice cliente"), cliente: t("Cliente"), motivo: t("Motivo"), lavorazione: t("Lavorazione"),
      stato: t("Stato", ["APERTO", "IN_LAVORAZIONE", "CHIUSO"]), scadenza: d("Scadenza"), tech_apparato: t("Apparato"),
      cod_fiscale: t("Codice fiscale"), motivo_disdetta: t("Motivo disdetta"), motivo_sostituzione: t("Motivo sostituzione"),
      operatore: t("Inserito da"),
    },
  },
  chiusure: {
    titolo: "Chiusure cassa", vista: "q_chiusure", ordine: "data",
    colonne: {
      data: d("Data"), tot: n("Totale"), contante: n("Contanti"), pos: n("POS"), differenza: n("Differenza"),
      findo_rate: n("Findo / Rate"), uscite: n("Uscite"), contanti_versati: n("Versati"), fondo_cassa: n("Fondo"),
      contante_contato: n("Contati"), totale_corrispettivi: n("Corrispettivi"), note: t("Note"),
    },
  },
  diario: {
    titolo: "Vendite e ricariche", vista: "q_diario", ordine: "data",
    colonne: {
      data: d("Data"), operatore: t("Operatore"), tipo: t("Tipo", ["VENDITA", "CARICO"]), importo: n("Importo"),
      contanti: n("Contanti"), pos: n("POS"), cliente: t("Cliente"), cellulare: t("Cellulare"), promo_attiva: t("Promo"),
      proposta_comm: t("Proposta"), esito: t("Esito", ["OK", "KO"]), tag: t("Tag"), note: t("Note"),
    },
  },
  registro: {
    titolo: "Registro modifiche", vista: "q_registro", soloAdmin: true, ordine: "id",
    colonne: {
      data: d("Data"), ora: t("Ora"), operatore: t("Utente"), tabella: t("Sezione"),
      azione: t("Azione", ["INSERT", "UPDATE", "DELETE"]), riga: t("Riga"), prima: t("Prima"), dopo: t("Dopo"),
    },
  },
} satisfies Record<string, Fonte>;

export type NomeFonte = keyof typeof CATALOGO;
export const FONTI = Object.keys(CATALOGO) as NomeFonte[];
export const fonteDi = (f: NomeFonte): Fonte => CATALOGO[f];

export const OPERATORI = {
  uguale: "è", diverso: "non è", contiene: "contiene", maggiore: "maggiore di", minore: "minore di",
  presente: "è compilato", vuoto: "è vuoto", periodo: "nel periodo", mese: "nel mese",
  da_oltre_giorni: "da più di (giorni)", ultimi_giorni: "negli ultimi (giorni)",
} as const;
export type Op = keyof typeof OPERATORI;

export const OP_PER_TIPO: Record<Tipo, Op[]> = {
  testo: ["contiene", "uguale", "diverso", "presente", "vuoto"],
  numero: ["maggiore", "minore", "uguale", "presente", "vuoto"],
  data: ["periodo", "mese", "da_oltre_giorni", "ultimi_giorni", "uguale", "maggiore", "minore", "presente", "vuoto"],
  si_no: ["uguale"],
};

export const PERIODI: Record<string, string> = {
  oggi: "oggi", ieri: "ieri", settimana: "questa settimana", mese: "questo mese",
  mese_scorso: "il mese scorso", anno: "quest'anno",
};

/** "*" come colonna = cerca in tutti i testi. */
export type Filtro = { col: string; op: Op; val: string };
export type Funzione = "conta" | "somma" | "media";
export type Piano = {
  fonte: NomeFonte;
  filtri: Filtro[];
  gruppi: string[];                              // fino a 2 livelli
  misura: { fn: Funzione; col: string } | null;  // null = elenco di righe
  ordina: { col: string; giu: boolean } | null;  // con una misura si ordina sul risultato
  limite: number;                                // righe per pagina, o gruppi mostrati
  colonne: string[];                             // vuoto = tutte
};

export const pianoVuoto = (fonte: NomeFonte): Piano =>
  ({ fonte, filtri: [], gruppi: [], misura: null, ordina: null, limite: 100, colonne: [] });

const oggetto = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const ha = (o: object, k: string) => Object.prototype.hasOwnProperty.call(o, k);

/** Unico ingresso per piani che arrivano da AI, browser o viste salvate.
 *  Se una parte non è ammessa si rifiuta tutto: meglio nessun risultato che uno sbagliato. */
export function validaPiano(v: unknown, ruolo: Ruol
