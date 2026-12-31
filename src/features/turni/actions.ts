"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { giornoValido, meseValido } from "@/lib/date";

const spiega = (m: string) => (m.includes("bloccato") ? "Il mese è bloccato: sbloccalo per modificarlo." : "Salvataggio non riuscito. Riprova.");

export async function segnaTurno(data: string, profile_id: string, codice: string | null, note: string | null): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!giornoValido(data)) return "Data non valida.";
  const { error } = codice === null
    ? await supabase.from("turni").delete().eq("data", data).eq("profile_id", profile_id)
    : await supabase.from("turni").upsert({ data, profile_id, codice, note: note?.trim().slice(0, 200) || null }, { onConflict: "data,profile_id" });
  if (error) return spiega(error.message);
  revalidatePath("/turni");
  return null;
}

export async function statoMese(mese: string, pubblicato: boolean, bloccato: boolean): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!meseValido(mese)) return "Mese non valido.";
  const { error } = await supabase.from("turni_mesi").upsert({ mese: `${mese}-01`, pubblicato: pubblicato === true, bloccato: bloccato === true });
  if (error) return spiega(error.message);
  revalidatePath("/turni");
  return null;
}
