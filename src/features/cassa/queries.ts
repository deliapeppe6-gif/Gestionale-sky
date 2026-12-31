import "server-only";
import { createClient } from "@/lib/supabase/server";
import { limitiMese } from "@/lib/date";
import { atteso, CAMPI, type Chiusura } from "./model";

type Client = Awaited<ReturnType<typeof createClient>>;

const SELEZIONE = `data, ${CAMPI.join(", ")}, contante_contato, uscite_note, note`;

const normalizza = (r: Record<string, unknown>) => {
  const c = { ...r } as unknown as Chiusura;
  CAMPI.forEach((k) => (c[k] = Number(r[k])));
  c.contante_contato = r.contante_contato === null ? null : Number(r.contante_contato);
  return c;
};

export async function chiusureDelMese(db: Client, mese: string): Promise<Chiusura[]> {
  const { inizio, fineEsclusa } = limitiMese(mese);
  const { data, error } = await db.from("chiusure").select(SELEZIONE)
    .gte("data", inizio).lt("data", fineEsclusa).order("data", { ascending: false });
  if (error) throw new Error("Lettura delle chiusure non riuscita.");
  return (data as unknown as Record<string, unknown>[]).map(normalizza);
}

export async function contestoCassa(db: Client, oggi: string) {
  const [prec, diOggi, param] = await Promise.all([
    db.from("chiusure").select(SELEZIONE).lt("data", oggi).order("data", { ascending: false }).limit(1),
    db.from("chiusure").select("data").eq("data", oggi).maybeSingle(),
    db.from("parametri").select("chiave, valore").in("chiave", ["tolleranza_cassa", "fondo_cassa_standard"]),
  ]);
  if (prec.error || diOggi.error || param.error) throw new Error("Lettura dei parametri di cassa non riuscita.");

  const p = (k: string, base: number) => Number(param.data.find((x) => x.chiave === k)?.valore ?? base);
  const ultima = (prec.data as unknown as Record<string, unknown>[]).map(normalizza)[0];
  return {
    tolleranza: p("tolleranza_cassa", 1),
    fondoProposto: ultima ? Math.max(0, ultima.contante_contato ?? atteso(ultima)) : p("fondo_cassa_standard", 0),
    oggiFatta: diOggi.data !== null,
  };
}
