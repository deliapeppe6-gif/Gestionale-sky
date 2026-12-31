import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { limitiMese } from "@/lib/date";
import type { Gara, Giorno, Inserimento, Soglia, Voce } from "./model";

type Client = Awaited<ReturnType<typeof createClient>>;

async function tuttiInserimenti(db: Client, inizio: string, fine: string) {
  const righe: Inserimento[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await db.from("gara_inserimenti").select("voce_id, data, operatore, quantita, quantita_ko")
      .gte("data", inizio).lt("data", fine).order("data").order("voce_id").order("operatore").range(da, da + 999);
    if (error) throw new Error("Lettura della gara non riuscita.");
    righe.push(...(data as Inserimento[]));
    if (data.length < 1000) return righe;
  }
}

export async function garaDelMese(db: Client, mese: string) {
  const { inizio, fineEsclusa } = limitiMese(mese);
  const [gara, soglie, voci, inserimenti, giornaliero, avanzamento] = await Promise.all([
    db.from("gare").select("*").eq("mese", inizio).maybeSingle(),
    db.from("gara_soglie").select("livello, punti_min").eq("mese", inizio).order("livello"),
    db.from("gara_voci").select("id, area, segmento, nome, punteggio, raddoppio, ordine").eq("mese", inizio).order("ordine").order("id"),
    tuttiInserimenti(db, inizio, fineEsclusa),
    db.from("gara_giornaliero").select("data, mnp, no_mnp, bundle, extra_cinema_sport, extra_calcio_uhd").gte("data", inizio).lt("data", fineEsclusa).order("data"),
    db.from("v_gara_avanzamento").select("giorni").eq("mese", inizio).maybeSingle(),
  ]);
  if (gara.error || soglie.error || voci.error || giornaliero.error || avanzamento.error) throw new Error("Lettura della gara non riuscita.");
  if (!gara.data) return null;
  const g = gara.data;
  return {
    gara: {
      mese: inizio, consolidata: Boolean(g.consolidata), giorni_override: g.giorni_override as number | null, base_proiezione: Number(g.base_proiezione),
      target_punti: Number(g.target_punti), target_sim: Number(g.target_sim), target_bundle: Number(g.target_bundle),
      peso_cinema_sport: Number(g.peso_cinema_sport), peso_calcio_uhd: Number(g.peso_calcio_uhd),
    } as Gara,
    soglie: soglie.data.map((s) => ({ livello: Number(s.livello), punti_min: Number(s.punti_min) })) as Soglia[],
    voci: voci.data.map((v) => ({ ...v, id: Number(v.id), punteggio: Number(v.punteggio) })) as Voce[],
    inserimenti: inserimenti.map((i) => ({ ...i, voce_id: Number(i.voce_id) })),
    giornaliero: giornaliero.data as Giorno[],
    giorni: Number(avanzamento.data?.giorni ?? 0),
  };
}

/** L'ultima gara prima del mese chiesto: serve per l'anteprima della copia. */
export async function garaPrecedente(db: Client, mese: string) {
  const { data, error } = await db.from("gare").select("mese").lt("mese", `${mese}-01`).order("mese", { ascending: false }).limit(1);
  if (error) throw new Error("Lettura della gara non riuscita.");
  return data[0] ? garaDelMese(db, String(data[0].mese).slice(0, 7)) : null;
}
