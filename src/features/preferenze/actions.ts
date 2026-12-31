"use server";

import { requireStaff } from "@/lib/auth";
import { leggiPreferenze, type Preferenze } from "./model";

export async function salvaPreferenze(p: Preferenze): Promise<string | null> {
  const { supabase, utente } = await requireStaff();
  const { error } = await supabase.from("preferenze").upsert({ utente: utente.id, dati: leggiPreferenze(p) });
  return error ? "Preferenze non salvate. Riprova." : null;
}
