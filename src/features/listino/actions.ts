"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { pulisci, type Dati, type VoceListino } from "./model";

const aggiorna = () => { revalidatePath("/listino"); revalidatePath("/diario"); };

export async function salvaVoceListino(v: VoceListino, nuova: boolean): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const x = pulisci(v);
  if ("errore" in x) return `Controlla i dati: ${x.errore}.`;
  const valori = { ...x.dati, attivo: v.attivo === true };
  const { error } = nuova ? await supabase.from("listino").insert(valori) : await supabase.from("listino").update(valori).eq("id", v.id);
  if (error) return error.code === "23505" ? "Questo codice esiste già nella categoria." : "Salvataggio non riuscito. Riprova.";
  aggiorna();
  return null;
}

/** Le righe si ricontrollano qui; entrano tutte insieme oppure nessuna. */
export async function importaListino(righe: Dati[]): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!Array.isArray(righe) || !righe.length || righe.length > 2000) return "Niente da importare.";
  const pulite: (Dati & { attivo: boolean })[] = [];
  for (const r of righe) {
    const x = pulisci(r);
    if ("errore" in x) return "Il file contiene righe non valide. Ricaricalo.";
    pulite.push({ ...x.dati, attivo: true });
  }
  const { error } = await supabase.from("listino").upsert(pulite, { onConflict: "categoria,codice" });
  if (error) return "Importazione non riuscita: non è stato cambiato niente.";
  aggiorna();
  return null;
}
