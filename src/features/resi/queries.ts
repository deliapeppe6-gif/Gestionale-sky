import "server-only";
import { createClient } from "@/lib/supabase/server";
import { limitiMese } from "@/lib/date";
import type { Reso } from "./columns";

type Client = Awaited<ReturnType<typeof createClient>>;

/** `mese` nullo = tutti i resi ancora in corso, di qualunque mese. */
export async function elencoResi(db: Client, mese: string | null): Promise<Reso[]> {
  const righe: Reso[] = [];
  // a blocchi: Supabase restituisce al massimo 1000 righe per richiesta
  for (let da = 0; ; da += 1000) {
    let q = db.from("q_resi").select("*");
    if (mese) {
      const { inizio, fineEsclusa } = limitiMese(mese);
      q = q.gte("data", inizio).lt("data", fineEsclusa);
    } else q = q.in("stato", ["APERTO", "IN_LAVORAZIONE", "ATTESA_CORRIERE", "PRONTO_RITIRO"]);
    const { data, error } = await q.order("data", { ascending: false }).order("id").range(da, da + 999);
    if (error) throw new Error("Lettura dei resi non riuscita.");
    righe.push(...(data as Reso[]));
    if (data.length < 1000) return righe;
  }
}

export async function giorniFermo(db: Client) {
  const { data } = await db.from("parametri").select("valore").eq("chiave", "giorni_scadenza_reso").maybeSingle();
  return Number(data?.valore ?? 7);
}

export async function opzioniResi(db: Client) {
  const { data, error } = await db.from("opzioni").select("lista, valore").eq("attivo", true).order("ordine").order("valore");
  if (error) throw new Error("Lettura dei menu non riuscita.");
  const per = (lista: string) => data.filter((o) => o.lista === lista).map((o) => o.valore as string);
  return {
    motivo: per("motivo"), lavorazione: per("lavorazione"), tech_apparato: per("tech_apparato"),
    motivo_disdetta: per("motivo_disdetta"), motivo_sostituzione: per("motivo_sostituzione"),
  };
}
export type OpzioniResi = Awaited<ReturnType<typeof opzioniResi>>;
