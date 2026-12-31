import { giornoValido, limitiMese, meseValido, spostaGiorni } from "@/lib/date";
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
      stato: t("Stato", ["APERTO", "IN_LAVORAZIONE", "ATTESA_CORRIERE", "PRONTO_RITIRO", "SOSTITUITO", "RIMBORSATO", "CHIUSO", "ANNULLATO"]), scadenza: d("Scadenza"), tech_apparato: t("Apparato"),
      cod_fiscale: t("Codice fiscale"), motivo_disdetta: t("Motivo disdetta"), motivo_sostituzione: t("Motivo sostituzione"),
      operatore: t("Inserito da"), seriale: t("Seriale"), giacenza: n("Giorni"),
      in_corso: { titolo: "In corso", tipo: "si_no" }, note: t("Note"),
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
      proposta_comm: t("Proposta"), esito: t("Esito", ["OK", "KO"]), tag: t("Tag"), categoria: t("Categoria"),
      altro_metodo: t("Altro pagamento", ["SATISPAY", "BONIFICO"]), note: t("Note"),
    },
  },
  registro: {
    titolo: "Registro modifiche", vista: "q_registro", soloAdmin: true, ordine: "id",
    colonne: {
      data: d("Data"), ora: t("Ora"), operatore: t("Utente"), tabella: t("Sezione"),
      azione: t("Azione", ["INSERT", "UPDATE", "DELETE", "EXPORT"]), riga: t("Riga"), prima: t("Prima"), dopo: t("Dopo"), email: t("Email"),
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
export function validaPiano(v: unknown, ruolo: Ruolo): Piano | null {
  if (!oggetto(v) || typeof v.fonte !== "string" || !ha(CATALOGO, v.fonte)) return null;
  const nome = v.fonte as NomeFonte;
  const fonte = fonteDi(nome);
  if (fonte.soloAdmin && ruolo !== "admin") return null;
  const esiste = (c: unknown): c is string => typeof c === "string" && ha(fonte.colonne, c);

  if (!Array.isArray(v.filtri) || v.filtri.length > 12) return null;
  const filtri: Filtro[] = [];
  for (const f of v.filtri) {
    if (!oggetto(f)) return null;
    const pulito = validaFiltro(fonte, f);
    if (!pulito) return null;
    filtri.push(pulito);
  }

  const gruppi = Array.isArray(v.gruppi) ? v.gruppi : [];
  if (gruppi.length > 2 || !gruppi.every(esiste) || new Set(gruppi).size !== gruppi.length) return null;

  let misura: Piano["misura"] = null;
  if (oggetto(v.misura)) {
    const { fn, col } = v.misura;
    if (fn === "conta") misura = { fn, col: "" };
    else if ((fn === "somma" || fn === "media") && esiste(col) && fonte.colonne[col].tipo === "numero") misura = { fn, col };
    else return null;
  } else if (gruppi.length) misura = { fn: "conta", col: "" };

  let ordina: Piano["ordina"] = null;
  if (oggetto(v.ordina)) {
    if (!misura && !esiste(v.ordina.col)) return null;
    ordina = { col: misura ? "" : String(v.ordina.col), giu: v.ordina.giu !== false };
  }

  const colonne = Array.isArray(v.colonne) ? v.colonne : [];
  if (!colonne.every(esiste)) return null;
  const limite = Math.min(200, Math.max(1, Math.trunc(Number(v.limite)) || 100));
  return { fonte: nome, filtri, gruppi, misura, ordina, limite, colonne };
}

function validaFiltro(fonte: Fonte, f: Record<string, unknown>): Filtro | null {
  const { col, op } = f;
  if (typeof col !== "string" || typeof op !== "string" || !ha(OPERATORI, op)) return null;
  const o = op as Op;
  let val = String(f.val ?? "").trim().slice(0, 100);

  if (col === "*") return o === "contiene" && val ? { col, op: o, val } : null;
  if (!ha(fonte.colonne, col)) return null;
  const c = fonte.colonne[col];
  if (!OP_PER_TIPO[c.tipo].includes(o)) return null;
  if (o === "presente" || o === "vuoto") return { col, op: o, val: "" };

  if (o === "periodo") return ha(PERIODI, val) ? { col, op: o, val } : null;
  if (o === "mese") return meseValido(val) ? { col, op: o, val } : null;
  if (o === "da_oltre_giorni" || o === "ultimi_giorni") return /^\d{1,4}$/.test(val) ? { col, op: o, val } : null;
  if (c.tipo === "data") return giornoValido(val) ? { col, op: o, val } : null;
  if (c.tipo === "numero") {
    val = val.replace(",", ".");
    return /^-?\d{1,9}(\.\d{1,2})?$/.test(val) ? { col, op: o, val } : null;
  }
  if (c.tipo === "si_no") return val === "true" || val === "false" ? { col, op: o, val } : null;
  if (c.valori && o !== "contiene") {
    val = val.toUpperCase().replace(/ /g, "_");
    return c.valori.includes(val) ? { col, op: o, val } : null;
  }
  return val ? { col, op: o, val } : null;
}

/** Date relative calcolate al momento della lettura: una vista su "ieri" resta sempre giusta. */
export function intervallo(f: Filtro, oggi: string): { da?: string; aEscluso?: string } | null {
  const domani = spostaGiorni(oggi, 1);
  const mese = (m: string) => { const l = limitiMese(m); return { da: l.inizio, aEscluso: l.fineEsclusa }; };
  if (f.op === "mese") return mese(f.val);
  if (f.op === "da_oltre_giorni") return { aEscluso: spostaGiorni(oggi, -Number(f.val)) };
  if (f.op === "ultimi_giorni") return { da: spostaGiorni(oggi, 1 - Number(f.val)), aEscluso: domani };
  if (f.op !== "periodo") return null;
  switch (f.val) {
    case "oggi": return { da: oggi, aEscluso: domani };
    case "ieri": return { da: spostaGiorni(oggi, -1), aEscluso: oggi };
    case "settimana": {
      const lunedi = spostaGiorni(oggi, -((new Date(oggi + "T00:00:00Z").getUTCDay() + 6) % 7));
      return { da: lunedi, aEscluso: spostaGiorni(lunedi, 7) };
    }
    case "mese": return mese(oggi.slice(0, 7));
    case "mese_scorso": return mese(spostaGiorni(oggi.slice(0, 7) + "-01", -1).slice(0, 7));
    default: return { da: oggi.slice(0, 4) + "-01-01", aEscluso: `${Number(oggi.slice(0, 4)) + 1}-01-01` };
  }
}

export function descriviFiltro(fonte: NomeFonte, f: Filtro): string {
  if (f.col === "*") return `Testo: ${f.val}`;
  const c = fonteDi(fonte).colonne[f.col];
  if (c.tipo === "si_no") return `${c.titolo}: ${f.val === "true" ? "sì" : "no"}`;
  if (f.op === "periodo") return `${c.titolo}: ${PERIODI[f.val]}`;
  if (f.op === "da_oltre_giorni") return `${c.titolo}: da più di ${f.val} giorni`;
  if (f.op === "ultimi_giorni") return `${c.titolo}: ultimi ${f.val} giorni`;
  const val = c.tipo === "numero" ? f.val.replace(".", ",") : f.val.replace(/_/g, " ");
  return `${c.titolo} ${OPERATORI[f.op]} ${val}`.trim();
}

export function descriviMisura(p: Piano): string {
  if (!p.misura) return "Elenco";
  const col = p.misura.col ? fonteDi(p.fonte).colonne[p.misura.col].titolo.toLowerCase() : "";
  const cosa = p.misura.fn === "conta" ? "Numero" : p.misura.fn === "somma" ? `Somma ${col}` : `Media ${col}`;
  return p.gruppi.length
    ? `${cosa} per ${p.gruppi.map((g) => fonteDi(p.fonte).colonne[g].titolo.toLowerCase()).join(" e ")}` : cosa;
}
