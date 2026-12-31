import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Ruolo } from "@/config/menu";

/** Una sola verifica per richiesta, anche se la chiedono cornice e pagina insieme. */
export const requireStaff = cache(async () => {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/login");

  const { data: profilo } = await supabase
    .from("profiles").select("id, nome, ruolo, attivo").eq("id", id).maybeSingle();
  if (!profilo?.attivo) redirect("/login?stato=non-attivo");

  return { supabase, utente: profilo as { id: string; nome: string; ruolo: Ruolo; attivo: boolean } };
});

export async function requireAdmin() {
  const sessione = await requireStaff();
  if (sessione.utente.ruolo !== "admin") redirect("/");
  return sessione;
}
