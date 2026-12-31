"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { giornoValido, meseValido } from "@/lib/date";
import { CAMPI_GIORNO, type Gara, type Giorno, type Inserimento, type Soglia, type Voce } from "./model";

const ok = (n: unknown, max: number) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n <= max;
const intero = (n: unknown, max: number) => ok(n, max) && Number.isInteger(n);
const aggiorna = () => { revalidatePath("/gare"); revalidatePath("/"); };
const spiega = (m: string | undefined) => (m?.includes("consolidato") ? "Il mese è consolidato: un admin deve riaprirlo." : "Salvataggio non riuscito. Riprova.");

export async function salvaQuantita(i: Inserimento): Promise<string | null> {
  const { supabase } = await requireStaff();
  if (!giornoValido(i.data) || !intero(i.voce_id, 1e12) || !intero(i.quantita, 9999) || !intero(i.quantita_ko, i.quantita)) return "Controlla le quantità.";
  const { error } = await supabase.from("gara_inserimenti").upsert({
    voce_id: i.voce_id, data: i.data, operatore: String(i.operatore).slice(0, 60), quantita: i.quantita, quantita_ko: i.quantita_ko,
  });
  if (error) return spiega(error.message);
  aggiorna();
  return null;
}

export async function salvaGiorno(g: Giorno): Promise<string | null> {
  const { supabase } = await requireStaff();
  if (!giornoValido(g.data) || !CAMPI_GIORNO.every(([k]) => intero(g[k], 9999))) return "Controlla le quantità.";
  const { error } = await supabase.from("gara_giornaliero").upsert({ data: g.data, ...Object.fromEntries(CAMPI_GIORNO.map(([k]) => [k, g[k]])) });
  if (error) return spiega(error.message);
  aggiorna();
  return null;
}

export async function copiaGara(da: string, a: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!meseValido(da) || !meseValido(a)) return "Mese non valido.";
  const { error } = await supabase.rpc("copia_gara", { da: `${da}-01`, a: `${a}-01` });
  if (error) return error.code === "23505" ? "Questo mese ha già una gara: non è stata sovrascritta." : "Copia non riuscita. Riprova.";
  aggiorna();
  return null;
}

export async function consolida(mese: string, consolidata: boolean): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("gare").update({ consolidata: consolidata === true }).eq("mese", mese).select("mese");
  if (error || !data?.length) return "Modifica non riuscita.";
  aggiorna();
  return null;
}

export async function salvaConfigurazione(gara: Gara, soglie: Soglia[], voci: Voce[]): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!giornoValido(gara.mese) || !intero(gara.base_proiezione, 31) || gara.base_proiezione < 1 || !ok(gara.target_punti, 99999) ||
    !intero(gara.target_sim, 99999) || !intero(gara.target_bundle, 99999) || !ok(gara.peso_cinema_sport, 100) || !ok(gara.peso_calcio_uhd, 100) ||
    (gara.giorni_override !== null && (!intero(gara.giorni_override, 31) || gara.giorni_override < 1))) return "Controlla obiettivi e giorni.";
  if (!soglie.length || !soglie.every((s, i) => ok(s.punti_min, 99999) && (i === 0 || s.punti_min > soglie[i - 1].punti_min)))
    return "Le soglie devono essere in ordine crescente.";
  if (!voci.every((v) => ok(v.punteggio, 999) && String(v.nome).trim())) return "Controlla nomi e punteggi.";

  const { mese, giorni_override, base_proiezione, target_punti, target_sim, target_bundle, peso_cinema_sport, peso_calcio_uhd } = gara;
  const g = await supabase.from("gare").update({ giorni_override, base_proiezione, target_punti, target_sim, target_bundle, peso_cinema_sport, peso_calcio_uhd })
    .eq("mese", mese).select("mese");
  if (g.error || !g.data?.length) return "Salvataggio non riuscito. Riprova.";
  const s = await supabase.from("gara_soglie").upsert(soglie.map((x, i) => ({ mese, livello: i + 1, punti_min: x.punti_min })));
  if (s.error) return spiega(s.error.message);
  const extra = await supabase.from("gara_soglie").delete().eq("mese", mese).gt("livello", soglie.length);
  if (extra.error) return spiega(extra.error.message);

  const riga = (v: Voce) => ({ mese, area: v.area === "Parco" ? "Parco" : "Prospect", segmento: v.segmento === "Business" ? "Business" : "Residenziali",
    nome: v.nome.trim().slice(0, 60), punteggio: v.punteggio, raddoppio: v.raddoppio === true, ordine: v.ordine });
  const esistenti = voci.filter((v) => v.id > 0);
  const nuove = voci.filter((v) => v.id <= 0);
  for (const v of esistenti) {
    const { error } = await supabase.from("gara_voci").update(riga(v)).eq("id", v.id).eq("mese", mese);
    if (error) return error.code === "23505" ? `Esiste già una voce "${v.nome}" in questo gruppo.` : spiega(error.message);
  }
  if (nuove.length) {
    const { error } = await supabase.from("gara_voci").insert(nuove.map(riga));
    if (error) return error.code === "23505" ? "Una delle voci nuove esiste già in quel gruppo." : spiega(error.message);
  }
  aggiorna();
  return null;
}

export async function eliminaVoce(id: number): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("gara_voci").delete().eq("id", id).select("id");
  if (error) return error.code === "23503" ? "Questa voce ha già delle quantità: non si può eliminare. Puoi mettere il punteggio a 0." : spiega(error.message);
  if (!data.length) return "Voce non trovata.";
  aggiorna();
  return null;
}
