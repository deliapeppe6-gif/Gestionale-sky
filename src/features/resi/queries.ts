import "server-only";
import { createClient } from "@/lib/supabase/server";
import { limitiMese } from "@/lib/date";
import type { Reso } from "./columns";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function elencoResi(db: Client, mese: string, giorno?: string): Promise<Reso[]> {
  const { inizio, fineEsclusa } = limitiMese(mese);
  const righe: Reso[] = [];
  // a blocchi: Supabase restituisce al massimo 1000 righe per richiesta
  for (let da = 0; ; da += 1000) {
    let q = db.from("resi").select("*, profiles(nome)");
    q = giorno ? q.eq("data", giorno) : q.gte("data", inizio).lt("data", fineEsclusa);
    const { data, error } = await q
      .order("data", { ascending: false }).order("created_at", { ascending: false }).order("id")
      .range(da, da + 999);
    if (error) throw new Error("Lettura dei resi non riuscita.");
    righe.push(...data.map(({ profiles, ...r }) => ({ ...r, operatore: profiles?.nome ?? "" }) as Reso));
    if (data.length < 1000) return righe;
  }
}

export async function opzioniResi(db: Client) {
  const { data, error } = await db.from("opzioni").select("lista, valore").eq("attivo", true).order("ordine");
  if (error) throw new Error("Lettura dei menu non riuscita.");
  const per = (lista: string) => data.filter((o) => o.lista === lista).map((o) => o.valore as string);
  return {
    motivo: per("motivo"), lavorazione: per("lavorazione"), tech_apparato: per("tech_apparato"),
    motivo_disdetta: per("motivo_disdetta"), motivo_sostituzione: per("motivo_sostituzione"),
  };
}
export type OpzioniResi = Awaited<ReturnType<typeof opzioniResi>>;
