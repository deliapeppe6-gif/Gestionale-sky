import "server-only";
import { createClient } from "@/lib/supabase/server";
import { limitiMese } from "@/lib/date";
import type { Opzioni, Riga } from "./model";

type Client = Awaited<ReturnType<typeof createClient>>;

const SELEZIONE = "id, data, operatore, tipo, importo, contanti, pos, cliente, cellulare, promo_attiva, proposta_comm, esito, tag_id, note, updated_at, categoria, altro_metodo";

export async function righeDelMese(db: Client, mese: string): Promise<Riga[]> {
  const { inizio, fineEsclusa } = limitiMese(mese);
  const righe: Riga[] = [];
  // a blocchi: Supabase restituisce al massimo 1000 righe per richiesta
  for (let da = 0; ; da += 1000) {
    const { data, error } = await db.from("diario").select(SELEZIONE)
      .gte("data", inizio).lt("data", fineEsclusa)
      .order("data", { ascending: false }).order("created_at", { ascending: false }).order("id")
      .range(da, da + 999);
    if (error) throw new Error("Lettura delle vendite non riuscita.");
    righe.push(...data.map((r) => ({
      ...r, importo: Number(r.importo), contanti: Number(r.contanti), pos: Number(r.pos),
    }) as Riga));
    if (data.length < 1000) return righe;
  }
}

/** Saldo con cui parte il mese. `null` se nessun admin ha mai impostato un saldo iniziale. */
export async function saldoPrecedente(db: Client, mese: string): Promise<number | null> {
  const primo = `${mese}-01`;
  const [impostato, ultimo] = await Promise.all([
    db.from("ricariche_mesi").select("mese").lte("mese", primo).limit(1),
    db.from("v_ricariche_mensili").select("mese, saldo_mese_precedente, saldo_attuale")
      .lte("mese", primo).order("mese", { ascending: false }).limit(1),
  ]);
  if (impostato.error || ultimo.error) throw new Error("Lettura del saldo non riuscita.");
  const r = ultimo.data[0];
  if (!impostato.data.length || !r) return null;
  return Number(r.mese === primo ? r.saldo_mese_precedente : r.saldo_attuale);
}

export async function opzioniDiario(db: Client): Promise<Opzioni> {
  const [voci, persone, listino] = await Promise.all([
    db.from("opzioni").select("id, lista, valore, escludi_cassa, escludi_saldo")
      .in("lista", ["operatore", "categoria", "promo", "proposta_comm", "tag"]).eq("attivo", true).order("ordine").order("valore"),
    db.from("profiles").select("nome").eq("attivo", true).order("nome"),
    db.from("listino").select("importo").eq("categoria", "RICARICA").eq("attivo", true).order("ordine"),
  ]);
  if (voci.error || persone.error || listino.error) throw new Error("Lettura dei menu non riuscita.");
  const per = (lista: string) => voci.data.filter((v) => v.lista === lista).map((v) => String(v.valore));
  const operatori = per("operatore");
  return {
    // finché non ci sono operatori in elenco si usano i nomi degli utenti attivi
    operatori: operatori.length ? operatori : persone.data.map((p) => String(p.nome)).filter(Boolean),
    categorie: per("categoria"),
    promo: per("promo"),
    proposte: per("proposta_comm"),
    tag: voci.data.filter((v) => v.lista === "tag").map((v) => ({
      id: Number(v.id), valore: String(v.valore), escludi_cassa: Boolean(v.escludi_cassa), escludi_saldo: Boolean(v.escludi_saldo),
    })),
    tagli: [...new Set<number>(listino.data.map((l) => Number(l.importo)).filter((n) => n > 0))],
  };
}
