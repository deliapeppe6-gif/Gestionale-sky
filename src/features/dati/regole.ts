import { pianoVuoto, type Filtro, type NomeFonte, type Piano } from "./catalogo";

const MESI = ["gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre",
  "ottobre", "novembre", "dicembre"];
const VUOTE = new Set(("a ad ai al alla alle agli all allo che chi ci con cosa da dal dalla dammi dei degli del della delle di e ed " +
  "elenco fammi fatto fatta fatte fatti fare ha hanno ho i il in la le lista lo gli mi mostra mostrami nel nella nei nelle non o per " +
  "piu quali quale qual quanto quanta quanti quante sono solo soltanto stato stata state stati su sul tra trova trovami tutte tutti un una " +
  "vedere vedi voglio euro giorni giorno cerca abbiamo c e").split(" "));

const piatto = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’]/g, " ");

/** Traduce senza AI le domande più comuni. `ignote` sono le parole non capite:
 *  se è vuoto, e la fonte è certa, il piano è completo e l'AI non serve. */
export function interpretaConRegole(domanda: string, contesto: NomeFonte | null, oggi: string):
  { piano: Piano; ignote: string[]; fonteCerta: boolean } {
  let r = ` ${piatto(domanda).replace(/[?!;:"]/g, " ").replace(/(\d)[.,](?=\s|$)/g, "$1").replace(/\s+/g, " ")} `;
  /** Se trova l'espressione la toglie dal testo e restituisce i gruppi. */
  const prendi = (re: RegExp) => {
    const m = re.exec(r);
    if (m) r = `${r.slice(0, m.index)} ${r.slice(m.index + m[0].length)}`.replace(/\s+/g, " ");
    return m;
  };
  const c = (testo: RegExp) => testo.test(r);

  const nominata: NomeFonte | null =
    c(/\bchi\b.*\bincassat/) ? "diario" : c(/\b(chiusur\w+|incass\w+|ammanch\w+|ammanco|eccedenz\w+|cassa|quadratur\w+)\b/) ? "chiusure"
      : c(/\b(ricaric\w+|vendit\w+)\b/) ? "diario"
        : c(/\b(clienti|cliente|aziend\w+|privat\w+|duplicat\w+)\b/) ? "clienti"
          : c(/\b(res[io]|sost\w*|soas)\b/) ? "resi"
            : c(/\b(p\.? ?iva|partita iva|partite iva)\b/) ? "clienti" : null;
  const fonte = nominata ?? contesto ?? "resi";

  const piano = pianoVuoto(fonte);
  const metti = (col: string, op: Filtro["op"], val = "") => piano.filtri.push({ col, op, val });
  const data = "data";
  const importo = fonte === "chiusure" ? "tot" : fonte === "diario" ? "importo" : fonte === "clienti" ? "resi" : null;

  // date (prima degli importi: "più di 7 giorni" non è un importo)
  let m = prendi(/\b(?:da )?(?:piu di|oltre) (\d{1,4}) giorni\b/);
  if (m) metti(data, "da_oltre_giorni", m[1]);
  m = prendi(/\b(?:negli |gli )?ultimi (\d{1,4}) giorni\b/);
  if (m) metti(data, "ultimi_giorni", m[1]);
  for (const [re, val] of [
    [/\b(?:di )?oggi\b/, "oggi"], [/\b(?:di )?ieri\b/, "ieri"], [/\bquesta settimana\b/, "settimana"],
    [/\b(?:questo|del|nel) mese(?! scorso| passato)\b/, "mese"], [/\b(?:il |del |nel )?(?:mese scorso|scorso mese|mese passato)\b/, "mese_scorso"],
    [/\bquest ?anno\b/, "anno"],
  ] as const) if (prendi(re)) metti(data, "periodo", val);
  m = prendi(new RegExp(`\\b(${MESI.join("|")})(?: (20\\d\\d))?\\b`));
  if (m) {
    const mm = String(MESI.indexOf(m[1]) + 1).padStart(2, "0");
    const anno = m[2] ?? (mm > oggi.slice(5, 7) ? String(Number(oggi.slice(0, 4)) - 1) : oggi.slice(0, 4));
    metti(data, "mese", `${anno}-${mm}`);
  }

  // importi
  const NUM = "(\\d+(?:[.,]\\d{1,2})?)";
  const cifra = (s: string) => s.replace(",", ".");
  const oltre = new RegExp(`(?:>|\\b(?:piu di|oltre|sopra|maggior\\w* (?:di|a)|superior\\w* a))(?: i)? ?€? ?${NUM} ?(?:€|euro)?`);
  const sotto = new RegExp(`(?:<|\\b(?:meno di|sotto|minor\\w* (?:di|a)|inferior\\w* a))(?: i)? ?€? ?${NUM} ?(?:€|euro)?`);
  if (fonte === "chiusure" && prendi(/\bammanch\w+|\bammanco\b/)) {
    m = prendi(oltre);
    metti("differenza", "minore", m ? `-${cifra(m[1])}` : "0");
  } else if (fonte === "chiusure" && prendi(/\beccedenz\w+/)) {
    m = prendi(oltre);
    metti("differenza", "maggiore", m ? cifra(m[1]) : "0");
  } else if (importo) {
    m = prendi(oltre);
    if (m) metti(importo, "maggiore", cifra(m[1]));
    m = prendi(sotto);
    if (m) metti(importo, "minore", cifra(m[1]));
    m = fonte === "diario" ? prendi(new RegExp(`\\b(?:da|di) ${NUM} ?(?:€|euro)`)) : null;
    if (m) metti(importo, "uguale", cifra(m[1]));
  }

  const PIVA = "(?:p\\.? ?iva|partita iva|partite iva)";
  if (fonte === "clienti") {
    if (prendi(new RegExp(`\\bsol(?:o|tanto|amente) (?:con )?(?:la )?${PIVA}`))) {
      metti("partita_iva", "presente");
      metti("cod_fiscale", "vuoto");
    }
    if (prendi(new RegExp(`\\bsenza (?:la )?${PIVA}`))) metti("partita_iva", "vuoto");
    if (prendi(new RegExp(PIVA))) metti("partita_iva", "presente");
    if (prendi(/\baziend\w+/)) metti("tipo", "uguale", "AZIENDA");
    if (prendi(/\bprivat\w+/)) metti("tipo", "uguale", "PRIVATO");
    if (prendi(/\b(?:doppi|duplicat\w+)\b/)) metti("duplicato", "uguale", "true");
    if (prendi(/\bsenza (?:il )?(?:telefono|numero|cellulare)\b/)) metti("telefono", "vuoto");
    if (prendi(/\bcon (?:il )?(?:telefono|numero|cellulare)\b/)) metti("telefono", "presente");
    if (prendi(/\bsenza (?:il )?(?:nome)\b/)) metti("nome", "vuoto");
  }
  if (fonte === "clienti" || fonte === "resi") {
    if (prendi(/\bsenza (?:il )?(?:codice fiscale|cf)\b/)) metti("cod_fiscale", "vuoto");
    if (prendi(/\bcon (?:il )?(?:codice fiscale|cf)\b/)) metti("cod_fiscale", "presente");
  }
  if (fonte === "resi") {
    if (prendi(/\bin lavorazione\b/)) metti("stato", "uguale", "IN_LAVORAZIONE");
    else if (prendi(/\b(?:apert[oi]|non chius[oi]|da chiudere)\b/)) metti("in_corso", "uguale", "true");
    else if (prendi(/\bchius[oi]\b/)) metti("stato", "uguale", "CHIUSO");
    if (prendi(/\bscadut[oi]\b/)) { metti("scadenza", "da_oltre_giorni", "0"); if (!piano.filtri.some((f) => f.col === "stato" || f.col === "in_corso")) metti("in_corso", "uguale", "true"); }
    if (prendi(/\bannullat[oi]\b/)) metti("stato", "uguale", "ANNULLATO");
    if (prendi(/\bpront[oi](?: al ritiro)?\b/)) metti("stato", "uguale", "PRONTO_RITIRO");
    if (prendi(/\bsostituzion[ei]\b/)) metti("lavorazione", "contiene", "SOSTITUZIONE");
    if (prendi(/\bsoas\b/)) metti("motivo", "contiene", "SOAS");
  }
  if (fonte === "diario") {
    metti("tipo", "uguale", "VENDITA");
    if (prendi(/\bko\b/)) metti("esito", "uguale", "KO");
    else {
      if (prendi(/\bok\b/)) metti("esito", "uguale", "OK");
      else metti("esito", "diverso", "KO");
    }
    if (c(/\bricaric/)) metti("categoria", "uguale", "RICARICA");
    if (prendi(/\b(?:con |in |col )?pos\b/)) metti("pos", "maggiore", "0");
    if (prendi(/\b(?:in |con )?contanti\b/)) metti("contanti", "maggiore", "0");
  }

  // classifiche, raggruppamenti, totali
  const persona = fonte === "diario" || fonte === "resi" ? "operatore" : null;
  const somma = () => (importo && fonte !== "clienti" ? { fn: "somma" as const, col: importo } : { fn: "conta" as const, col: "" });
  if (persona && c(/\bchi\b/) && prendi(/\b(?:piu|meno|meglio)\b/)) {
    piano.gruppi = [persona];
    piano.misura = c(/\bincassat\w+\b/) ? somma() : { fn: "conta", col: "" };
    piano.ordina = { col: "", giu: !/\bmeno\b/.test(piatto(domanda)) };
  }
  for (const [re, col] of [[/\bper (?:ogni )?operatore\b/, "operatore"], [/\bper (?:ogni )?giorno\b/, "data"],
    [/\bper (?:ogni )?motivo\b/, "motivo"], [/\bper (?:ogni )?(?:stato)\b/, "stato"], [/\bper (?:ogni )?promo\b/, "promo_attiva"]] as const) {
    const ammessa = col === "data" || (col === "operatore" && persona) || (fonte === "resi" && (col === "motivo" || col === "stato")) ||
      (fonte === "diario" && col === "promo_attiva");
    if (ammessa && piano.gruppi.length < 2 && !piano.gruppi.includes(col) && prendi(re)) piano.gruppi.push(col);
  }
  if (prendi(/\b(?:totale|somma|incassat\w+|incasso)\b/)) piano.misura = somma();
  else if (prendi(/\bmedia\b/) && somma().fn === "somma") piano.misura = { fn: "media", col: somma().col };
  else if (!piano.misura && (piano.gruppi.length || prendi(/\bquant[ie]\b/))) piano.misura = { fn: "conta", col: "" };

  // parole che indicano solo la fonte
  r = r.replace(/\b(chiusur\w+|cassa|quadratur\w+|ricaric\w+|vendit\w+|client[ei]|res[io]|sost)\b/g, " ");
  const ignote = r.split(/[^a-z0-9@._+-]+/).map((p) => p.replace(/^[._-]+|[._-]+$/g, "")).filter((p) => p && !VUOTE.has(p));
  return { piano, ignote, fonteCerta: Boolean(nominata ?? contesto) };
}

/** Senza AI le parole non capite diventano una ricerca nel testo. */
export const conTesto = ({ piano, ignote }: { piano: Piano; ignote: string[] }): Piano =>
  ignote.length ? { ...piano, filtri: [...piano.filtri, { col: "*", op: "contiene", val: ignote.join(" ").slice(0, 100) }] } : piano;
