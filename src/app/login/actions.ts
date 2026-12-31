"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function accedi(_: string | null, form: FormData): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(form.get("email") ?? ""),
    password: String(form.get("password") ?? ""),
  });
  if (error) return "Email o password non corrette. Riprova.";

  const { data: profilo } = await supabase
    .from("profiles").select("attivo").eq("id", data.user.id).maybeSingle();
  if (!profilo?.attivo) {
    await supabase.auth.signOut();
    return "Il tuo utente non è ancora attivo. Chiedi a un admin di attivarlo.";
  }
  redirect("/");
}

export async function esci() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
