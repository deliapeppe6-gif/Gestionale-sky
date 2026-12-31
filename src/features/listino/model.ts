import { leggiImporto } from "@/features/cassa/model";

export type VoceListino = { id: number; categoria: string; codice: string; descrizione: string; importo: number | null; vincoli: string | null; attivo: boolean };
export type Dati = Omit<VoceListino, "id" | "attivo">;

export function pulisci(v: Dati): { dati: Dati } | { errore: string } {
  const t = (x: unknown, max: number) => (typeof x === "string" ? x.trim().slice(0, max) : "");
  const dati = { categoria: t(v.categoria, 40).toUpperCase(), codice: t(v.codice, 60), descrizione: t(v.descrizione, 300), importo: v.importo, vincoli: t(v.vincoli, 300) || null };
  if (!dati.categoria || !dati.codice) return { errore: "servono categoria e codice" };
  if (dati.importo !== null && (typeof dati.importo !== "number" || !Number.isFinite(dati.importo) || dati.importo < 0 || dati.importo > 99999)) return { errore: "importo non valido" };
  return { dati };
}

/** Lettore CSV minimo: separatore ; oppure , e testi tra virgolette. */
export function leggiCsv(testo: string): string[][] {
  const t = testo.replace(/^\uFEFF/, "");
  const sep = (t.split(/\r?\n/, 1)[0].match(/;/g) ?? []).length >= 1 ? ";" : ",";
  const righe: string[][] = [[""]];
  let dentro = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    const riga = righe[righe.length - 1];
    if (dentro) {
      if (c === '"' && t[i + 1] === '"') { riga[riga.length - 1] += '"'; i++; }
      else if (c === '"') dentro = false;
      else riga[riga.length - 1] += c;
    } else if (c === '"') dentro = true;
    else if (c === sep) riga.push("");
    else if (c === "\n") righe.push([""]);
    else if (c !== "\r") riga[riga.length - 1] += c;
  }
  return righe.filter((r) => r.some((x) => x.trim()));
}

export type Esame = { riga: number; dati?: Dati; esito: "nuova" | "cambia" | "uguale" | "scarto"; dettaglio: string };

/** Confronta il file con il listino senza salvare niente. */
export function esamina(testo: string, attuali: VoceListino[]): Esame[] | string {
  const righe = leggiCsv(testo);
  const testa = (righe[0] ?? []).map((x) => x.trim().toLowerCase());
  const pos = (n: string) => testa.indexOf(n);
  if (pos("categoria") < 0 || pos("codice") < 0) return "La prima riga deve avere almeno le colonne categoria e codice.";
  if (righe.length > 2001) return "Massimo 2000 righe per volta.";
  const viste = new Set<string>();
  return righe.slice(1).map((r, i): Esame => {
    const prendi = (n: string) => (pos(n) < 0 ? "" : (r[pos(n)] ?? "").trim());
    const grezzo = prendi("importo");
    const importo = grezzo ? leggiImporto(grezzo) : null;
    if (grezzo && importo === null) return { riga: i + 2, esito: "scarto", dettaglio: `importo non valido: ${grezzo}` };
    const x = pulisci({ categoria: prendi("categoria"), codice: prendi("codice"), descrizione: prendi("descrizione"), importo, vincoli: prendi("vincoli") });
    if ("errore" in x) return { riga: i + 2, esito: "scarto", dettaglio: x.errore };
    const d = x.dati;
    const chiave = `${d.categoria}|${d.codice}`;
    if (viste.has(chiave)) return { riga: i + 2, esito: "scarto", dettaglio: `${d.codice} è già presente più in alto nel file` };
    viste.add(chiave);
    const ora = attuali.find((a) => a.categoria === d.categoria && a.codice === d.codice);
    if (!ora) return { riga: i + 2, dati: d, esito: "nuova", dettaglio: d.codice };
    const diversi = (["descrizione", "importo", "vincoli"] as const).filter((k) => (ora[k] || null) !== (d[k] || null));
    if (!diversi.length && ora.attivo) return { riga: i + 2, esito: "uguale", dettaglio: d.codice };
    return { riga: i + 2, dati: d, esito: "cambia", dettaglio: `${d.codice}: ${diversi.map((k) => `${k} da "${ora[k] ?? ""}" a "${d[k] ?? ""}"`).join(", ") || "torna attiva"}` };
  });
}
