import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Ruolo } from "@/config/menu";

export async function requireStaff() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const id = data?.claims?.sub;
  if (!id) redirect("/login");

  const { data: profilo } = await supabase
    .from("profiles").select("id, nome, ruolo, attivo").eq("id", id).maybeSingle();
  if (!profilo?.attivo) redirect("/login?stato=non-attivo");

  return { supabase, utente: profilo as { id: string; nome: string; ruolo: Ruolo; attivo: boolean } };
}

export async function requireAdmin() {
  const sessione = await requireStaff();
  if (sessione.utente.ruolo !== "admin") redirect("/");
  return sessione;
}
