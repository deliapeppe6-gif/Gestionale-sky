"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import type { Stato } from "@/features/resi/stati";

export type Cliente = {
  id: string; cod_clt: string | null; nome: string; cod_fiscale: string | null; partita_iva: string | null;
  telefono: string | null; email: string | null; note: string | null; updated_at: string;
};
export type Scheda = {
  cliente: Cliente; codici: string[];
  resi: { id: string; data: string; motivo: string; stato: Stato }[];
  vendite: { id: string; data: string; importo: number; categoria: string; esito: string | null }[];
  doppioni: Pick<Cliente, "id" | "cod_clt" | "nome" | "cod_fiscale" | "partita_iva" | "telefono">[];
};

const CAMPI = "id, cod_clt, nome, cod_fiscale, partita_iva, telefono, email, note, updated_at";

export async function schedaCliente(id: string): Promise<Scheda | null> {
  const { supabase } = await requireStaff();
  const [c, codici, resi, vendite] = await Promise.all([
    supabase.from("clienti").select(CAMPI).eq("id", id).maybeSingle(),
    supabase.from("clienti_codici").select("cod_clt").eq("cliente_id", id),
    supabase.from("resi").select("id, data, motivo, stato").eq("cliente_id", id).order("data", { ascending: false }).limit(50),
    supabase.from("diario").select("id, data, importo, categoria, esito").eq("cliente_id", id).order("data", { ascending: false }).limit(50),
  ]);
  if (c.error || !c.data || codici.error || resi.error || vendite.error) return null;
  const cliente = c.data as Cliente;

  const uguali = (["cod_fiscale", "partita_iva", "telefono"] as const).filter((k) => cliente[k]);
  const trovati = await Promise.all(uguali.map((k) =>
    supabase.from("clienti").select("id, cod_clt, nome, cod_fiscale, partita_iva, telefono").eq(k, cliente[k] as string).neq("id", id).limit(5)));
  const doppioni = new Map(trovati.flatMap((t) => (t.data ?? []) as Scheda["doppioni"]).map((d) => [d.id, d]));

  return {
    cliente, codici: codici.data.map((x) => String(x.cod_clt)), resi: resi.data as Scheda["resi"],
    vendite: vendite.data.map((v) => ({ ...v, importo: Number(v.importo) })) as Scheda["vendite"], doppioni: [...doppioni.values()],
  };
}

export async function salvaCliente(c: Cliente, nuovo: boolean): Promise<string | null> {
  const { supabase, utente } = await requireStaff();
  if (utente.ruolo !== "admin") {
    const { data } = await supabase.from("permessi").select("concesso").eq("chiave", "clienti_modifica").maybeSingle();
    if (data?.concesso === false) return "Non hai il permesso di modificare i clienti.";
  }
  const t = (v: unknown, max: number) => (typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null);
  const codice = (v: unknown) => t(v, 30)?.replace(/\s/g, "").toUpperCase() ?? null;
  const valori = {
    cod_clt: t(c.cod_clt, 12), nome: t(c.nome, 120) ?? "", cod_fiscale: codice(c.cod_fiscale), partita_iva: codice(c.partita_iva),
    telefono: t(c.telefono, 30)?.replace(/[\s./-]/g, "") ?? null, email: t(c.email, 120), note: t(c.note, 1000),
  };
  if (!valori.cod_clt && !valori.nome) return "Scrivi almeno il codice cliente o il nome.";
  if (valori.cod_clt && !/^\d{3,12}$/.test(valori.cod_clt)) return "Il codice cliente deve contenere solo numeri (da 3 a 12).";
  if (valori.cod_fiscale && !/^[A-Z0-9]{16}$/.test(valori.cod_fiscale)) return "Il codice fiscale deve avere 16 caratteri.";
  if (valori.partita_iva && !/^\d{11}$/.test(valori.partita_iva)) return "La partita IVA deve avere 11 cifre.";
  if (valori.telefono && !/^\+?\d{6,15}$/.test(valori.telefono)) return "Il telefono deve contenere solo numeri.";
  if (valori.email && !/^\S+@\S+\.\S+$/.test(valori.email)) return "Controlla l'email.";

  const { data, error } = nuovo
    ? await supabase.from("clienti").insert(valori).select("id")
    : await supabase.from("clienti").update(valori).eq("id", c.id).eq("updated_at", c.updated_at).select("id");
  if (error?.code === "23505") return "Esiste già un cliente con questo codice.";
  if (error) return "Salvataggio non riuscito. Riprova.";
  if (!data.length) return "Un collega ha appena modificato questa scheda. Riaprila e riprova.";
  revalidatePath("/clienti");
  return null;
}

export async function unisciClienti(tieni: string, togli: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("unisci_clienti", { tieni, togli });
  if (error) return "Unione non riuscita. Riprova.";
  revalidatePath("/clienti");
  return null;
}

/** Diritto alla cancellazione: toglie i dati personali da scheda, resi, vendite e registro. I numeri restano. */
export async function anonimizzaCliente(id: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { error } = await supabase.rpc("anonimizza_cliente", { quale: id });
  if (error) return "Cancellazione non riuscita. Riprova.";
  revalidatePath("/clienti");
  return null;
}
