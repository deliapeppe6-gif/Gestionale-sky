"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { leggiReso } from "./schema";

export type Esito = { ok?: string; errore?: string; n: number };

export async function salvaReso(prima: Esito, form: FormData): Promise<Esito> {
  const { supabase } = await requireStaff();
  const letto = leggiReso(form);
  if ("errore" in letto) return { errore: letto.errore, n: prima.n };

  const id = String(form.get("id") ?? "");
  const { data, error } = id
    ? await supabase.from("resi").update(letto.valori).eq("id", id).select("id")
    : await supabase.from("resi").insert(letto.valori).select("id");
  if (error || !data?.length) return { errore: "Salvataggio non riuscito. Controlla la connessione e riprova.", n: prima.n };

  revalidatePath("/resi");
  revalidatePath("/");
  return { ok: id ? "Modifica salvata" : `Salvato il cliente ${letto.valori.cod_clt}`, n: prima.n + 1 };
}

export async function eliminaReso(id: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("resi").delete().eq("id", id).select("id");
  if (error || !data?.length) return "Eliminazione non riuscita.";
  revalidatePath("/resi");
  revalidatePath("/");
  return null;
}
