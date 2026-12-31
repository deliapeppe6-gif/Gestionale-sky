import type { ColonnaG } from "@/components/ui/Griglia";
import type { Opzioni, Riga, Valori } from "./model";

const voci = (x: string[], vuota?: string) => [...(vuota ? [{ valore: "", testo: vuota }] : []), ...x.map((v) => ({ valore: v, testo: v }))];

/** Colonne della vista a griglia. Con `salva` le celle si modificano sul posto. */
export function colonneGriglia(o: Opzioni, salva: ((r: Riga, v: Partial<Valori>) => void) | null): ColonnaG<Riga>[] {
  const cella = (scelte: { valore: string; testo: string }[] | undefined, f: (v: string, r: Riga) => Partial<Valori>) =>
    salva ? { scelte, salva: (r: Riga, v: string) => salva(r, f(v, r)), consentita: (r: Riga) => r.tipo === "VENDITA" } : undefined;
  return [
    { chiave: "data", titolo: "Data", tipo: "data", valore: (r) => r.data },
    { chiave: "operatore", titolo: "Operatore", valore: (r) => r.operatore, modifica: cella(voci(o.operatori), (v) => ({ operatore: v })) },
    { chiave: "cliente", titolo: "Cliente", valore: (r) => (r.tipo === "CARICO" ? "Carico credito" : r.cliente), modifica: cella(undefined, (v) => ({ cliente: v })) },
    { chiave: "importo", titolo: "Importo", tipo: "euro", totale: true, valore: (r) => r.importo,
      // chi aveva pagato tutto in un modo continua a pagare tutto in quel modo
      modifica: cella(undefined, (v, r) => { const n = Number(v); return { importo: n, contanti: r.contanti === r.importo ? n : r.contanti, pos: r.pos === r.importo ? n : r.pos }; }) },
    { chiave: "contanti", titolo: "Contanti", tipo: "euro", totale: true, valore: (r) => r.contanti, modifica: cella(undefined, (v) => ({ contanti: Number(v) })) },
    { chiave: "pos", titolo: "POS", tipo: "euro", totale: true, valore: (r) => r.pos, modifica: cella(undefined, (v) => ({ pos: Number(v) })) },
    { chiave: "altro", titolo: "Altro pagamento", valore: (r) => r.altro_metodo, modifica: cella([{ valore: "", testo: "Nessuno" }, { valore: "SATISPAY", testo: "Satispay" }, { valore: "BONIFICO", testo: "Bonifico" }], (v) => ({ altro_metodo: v === "SATISPAY" || v === "BONIFICO" ? v : null })) },
    { chiave: "categoria", titolo: "Categoria", valore: (r) => (r.tipo === "VENDITA" ? r.categoria : null), modifica: cella(voci(o.categorie), (v) => ({ categoria: v })) },
    { chiave: "esito", titolo: "Esito", valore: (r) => r.esito, modifica: cella([{ valore: "", testo: "Nessuno" }, { valore: "OK", testo: "OK" }, { valore: "KO", testo: "KO" }], (v) => ({ esito: v === "OK" || v === "KO" ? v : null })) },
    { chiave: "cellulare", titolo: "Cellulare", valore: (r) => r.cellulare, modifica: cella(undefined, (v) => ({ cellulare: v })) },
    { chiave: "promo", titolo: "Promo", valore: (r) => r.promo_attiva, modifica: cella(voci(o.promo, "Nessuna"), (v) => ({ promo_attiva: v })) },
    { chiave: "proposta", titolo: "Proposta", valore: (r) => r.proposta_comm, modifica: cella(voci(o.proposte, "Nessuna"), (v) => ({ proposta_comm: v })) },
    { chiave: "tag", titolo: "Tag", valore: (r) => o.tag.find((t) => t.id === r.tag_id)?.valore ?? null,
      modifica: cella([{ valore: "", testo: "Nessuno" }, ...o.tag.map((t) => ({ valore: t.valore, testo: t.valore }))], (v) => ({ tag_id: o.tag.find((t) => t.valore === v)?.id ?? null })) },
    { chiave: "note", titolo: "Note", valore: (r) => r.note, modifica: cella(undefined, (v) => ({ note: v })) },
  ];
}
