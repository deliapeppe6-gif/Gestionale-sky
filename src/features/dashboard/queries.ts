import "server-only";
import { createClient } from "@/lib/supabase/server";
import { meseCorrente, oggi } from "@/lib/date";

export async function riepilogo(db: Awaited<ReturnType<typeof createClient>>) {
  const giorno = oggi();
  const mese = `${meseCorrente()}-01`;
  const [resi, diario, cassa, gara, soglie] = await Promise.all([
    db.from("resi").select("id", { count: "exact", head: true }).eq("data", giorno),
    db.from("v_diario").select("importo, tipo, conta_cassa").eq("data", giorno),
    db.from("chiusure").select("tot").eq("data", giorno).maybeSingle(),
    db.from("v_gara_avanzamento").select("*").eq("mese", mese).maybeSingle(),
    db.from("gara_soglie").select("livello, punti_min").eq("mese", mese).order("livello"),
  ]);
  if (resi.error || diario.error || cassa.error || gara.error || soglie.error)
    throw new Error("Lettura del riepilogo non riuscita.");

  const ricariche = diario.data.filter((d) => d.tipo === "VENDITA" && d.conta_cassa);
  return {
    operazioni: (resi.count ?? 0) + diario.data.filter((d) => d.tipo === "VENDITA").length,
    totaleCassa: cassa.data ? Number(cassa.data.tot) : null,
    ricariche: ricariche.length,
    importoRicariche: ricariche.reduce((s, d) => s + Number(d.importo), 0),
    gara: gara.data,
    soglie: soglie.data,
  };
}
