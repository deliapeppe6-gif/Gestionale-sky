"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { giornoValido } from "@/lib/date";
import { CAMPI, type Chiusura } from "./model";

const importoOk = (n: unknown) => typeof n === "number" && Number.isFinite(n) && n >= 0 && n < 10_000_000;

export async function salvaChiusura(c: Chiusura, nuova: boolean): Promise<string | null> {
  const { supabase } = await requireStaff();
  if (!giornoValido(c.data)) return "Scegli una data valida.";
  if (!CAMPI.every((k) => importoOk(c[k]))) return "Controlla gli importi.";
  if (c.contante_contato !== null && !importoOk(c.contante_contato)) return "Controlla il contante contato.";

  // si scrivono solo i campi previsti, mai l'oggetto ricevuto dal browser
  const valori = {
    ...Object.fromEntries(CAMPI.map((k) => [k, c[k]])),
    contante_contato: c.contante_contato,
    uscite_note: c.uscite_note?.slice(0, 300) || null,
    note: c.note?.slice(0, 1000) || null,
  };
  const { data, error } = nuova
    ? await supabase.from("chiusure").insert({ data: c.data, ...valori }).select("data")
    : await supabase.from("chiusure").update(valori).eq("data", c.data).select("data");

  if (error?.code === "23505") return "Per questo giorno esiste già una chiusura: aprila dallo storico.";
  if (error || !data?.length) return "Salvataggio non riuscito. Controlla la connessione e riprova.";
  revalidatePath("/cassa");
  revalidatePath("/");
  return null;
}

export async function eliminaChiusura(giorno: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("chiusure").delete().eq("data", giorno).select("data");
  if (error || !data?.length) return "Eliminazione non riuscita.";
  revalidatePath("/cassa");
  revalidatePath("/");
  return null;
}
