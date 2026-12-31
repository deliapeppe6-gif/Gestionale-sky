import type { Cella, Riga } from "@/features/dati/esegui";

/** Colonne che non escono mai dal negozio: all'AI arriva un segnaposto, sempre lo stesso per lo stesso valore. */
const SEGRETE: Record<string, string> = {
  nome: "CLIENTE", cliente: "CLIENTE", cod_clt: "CODICE", cod_fiscale: "FISCALE", partita_iva: "PIVA", telefono: "TEL", cellulare: "TEL",
  email: "EMAIL", operatore: "PERSONA", seriale: "SERIALE",
};
/** Testi liberi: possono contenere qualunque cosa, quindi l'AI sa solo che ci sono. */
const LIBERE = new Set(["note", "prima", "dopo", "riga", "motivo_stato"]);
const pulisci = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Sostituisce i dati personali con segnaposto e li rimette nelle risposte. La mappa resta fra server e iPad dell'utente. */
export class Maschera {
  private versoToken = new Map<string, string>();
  private versoVero = new Map<string, string>();

  constructor(mappa: [string, string][] = []) {
    for (const [token, vero] of mappa.slice(0, 5000)) {
      if (!/^\[[A-Z]+_\d+\]$/.test(token) || typeof vero !== "string") continue;
      this.versoVero.set(token, vero);
      this.versoToken.set(`${token.slice(1).split("_")[0]}|${vero.toLowerCase()}`, token);
    }
  }
  token(tipo: string, vero: string): string {
    const chiave = `${tipo}|${vero.toLowerCase()}`;
    let t = this.versoToken.get(chiave);
    if (!t) {
      t = `[${tipo}_${this.versoToken.size + 1}]`;
      this.versoToken.set(chiave, t);
      this.versoVero.set(t, vero);
    }
    return t;
  }
  cella(col: string, v: Cella): Cella {
    if (v === null || v === "") return v;
    if (LIBERE.has(col)) return "(testo riservato)";
    return SEGRETE[col] ? this.token(SEGRETE[col], String(v)) : v;
  }
  riga(r: Riga): Riga {
    return Object.fromEntries(Object.entries(r).map(([k, v]) => [k, this.cella(k, v)]));
  }
  /** Maschera un testo scritto dall'utente: codici, telefoni, email e i nomi noti passati in `nomi`. */
  testo(s: string, nomi: { tipo: string; nome: string }[]): string {
    let t = s.replace(/\S+@\S+\.\S+/g, (x) => this.token("EMAIL", x))
      .replace(/\b[a-z]{6}\d{2}[a-z]\d{2}[a-z]\d{3}[a-z]\b/gi, (x) => this.token("FISCALE", x.toUpperCase()))
      .replace(/(?<!\d)(?:\+39 ?)?3\d{2}[ .-]\d{3}[ .-]?\d{3,4}(?!\d)/g, (x) => this.token("TEL", x.replace(/[ .-]/g, "")))
      .replace(/(?<![\d[_.,-])\+?\d{6,15}(?![\d\]]|[.,-]\d)/g, (x) => this.token("CODICE", x));
    for (const { tipo, nome } of [...nomi].sort((a, b) => b.nome.length - a.nome.length))
      t = t.replace(new RegExp(`(?<![\\p{L}_[])${pulisci(nome)}(?![\\p{L}_\\]])`, "giu"), () => this.token(tipo, nome));
    return t;
  }
  svela(s: string): string {
    return s.replace(/\[[A-Z]+_\d+\]/g, (t) => this.versoVero.get(t) ?? t);
  }
  svelaTutto<T>(x: T): T {
    if (typeof x === "string") return this.svela(x) as T;
    if (Array.isArray(x)) return x.map((y) => this.svelaTutto(y)) as T;
    if (typeof x === "object" && x !== null) return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, this.svelaTutto(v)])) as T;
    return x;
  }
  get mappa(): [string, string][] { return [...this.versoVero]; }
}
