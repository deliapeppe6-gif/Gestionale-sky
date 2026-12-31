import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { meseCorrente, mesePrima, oggi, spostaGiorni } from "@/lib/date";

type Client = Awaited<ReturnType<typeof createClient>>;

async function venditeDa(db: Client, inizio: string) {
  const righe: { data: string; importo: number }[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await db.from("v_diario").select("id, data, importo").eq("tipo", "VENDITA").eq("conta_cassa", true)
      .gte("data", inizio).order("data").order("id").range(da, da + 999);
    if (error) throw new Error("Lettura del riepilogo non riuscita.");
    righe.push(...data.map((r) => ({ data: String(r.data), importo: Number(r.importo) })));
    if (data.length < 1000) return righe;
  }
}

export async function riepilogo(db: Client) {
  const giorno = oggi();
  const ieri = spostaGiorni(giorno, -1);
  const mese = meseCorrente();
  const prima = mesePrima(mese);
  const [vendite, resiOggi, inCorso, chiusure, scadenze, gara, soglie, parametri] = await Promise.all([
    venditeDa(db, `${prima}-01`),
    db.from("resi").select("id", { count: "exact", head: true }).eq("data", giorno),
    db.from("q_resi").select("giacenza").eq("in_corso", true).limit(1000),
    db.from("chiusure").select("data, tot, differenza").gte("data", spostaGiorni(giorno, -7)).order("data", { ascending: false }),
    db.from("promemoria").select("scadenza").is("fatto_il", null).not("scadenza", "is", null).limit(1000),
    db.from("v_gara_avanzamento").select("*").eq("mese", `${mese}-01`).maybeSingle(),
    db.from("gara_soglie").select("livello, punti_min").eq("mese", `${mese}-01`).order("livello"),
    db.from("parametri").select("chiave, valore").in("chiave", ["giorni_scadenza_reso", "giorni_avviso_scadenze", "tolleranza_cassa"]),
  ]);
  if (resiOggi.error || inCorso.error || chiusure.error || scadenze.error || gara.error || soglie.error || parametri.error)
    throw new Error("Lettura del riepilogo non riuscita.");

  const par = (k: string, base: number) => Number(parametri.data.find((x) => x.chiave === k)?.valore ?? base);
  const somma = (f: (d: string) => boolean) => vendite.reduce((s, v) => (f(v.data) ? s + Math.round(v.importo * 100) : s), 0) / 100;
  const numeroGiorno = giorno.slice(8);
  const fermo = par("giorni_scadenza_reso", 7);
  const limite = spostaGiorni(giorno, par("giorni_avviso_scadenze", 7));
  const diOggi = chiusure.data.find((c) => c.data === giorno);
  const diIeri = chiusure.data.find((c) => c.data === ieri);
  const lavoratoIeri = vendite.some((v) => v.data === ieri);

  return {
    vendutoOggi: somma((d) => d === giorno), numeroOggi: vendite.filter((v) => v.data === giorno).length, vendutoIeri: somma((d) => d === ieri),
    vendutoMese: somma((d) => d.startsWith(mese)),
    // stesso tratto del mese prima, per un confronto alla pari
    vendutoPrima: somma((d) => d.startsWith(prima) && d.slice(8) <= numeroGiorno),
    settimana: Array.from({ length: 14 }, (_, i) => { const d = spostaGiorni(giorno, i - 13); return { data: d, tot: somma((x) => x === d) }; }),
    resiOggi: resiOggi.count ?? 0, resiInCorso: inCorso.data.length, resiFermi: inCorso.data.filter((r) => Number(r.giacenza) > fermo).length, fermo,
    totaleCassa: diOggi ? Number(diOggi.tot) : null,
    mancaIeri: !diIeri && lavoratoIeri,
    differenze: chiusure.data.filter((c) => c.differenza !== null && Math.abs(Number(c.differenza)) > par("tolleranza_cassa", 1)).length,
    scadute: scadenze.data.filter((s) => s.scadenza < giorno).length,
    inArrivo: scadenze.data.filter((s) => s.scadenza >= giorno && s.scadenza <= limite).length,
    gara: gara.data, soglie: soglie.data,
  };
}
