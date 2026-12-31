"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";

const RIPROVA = "Salvataggio non riuscito. Riprova.";
const LISTE = ["motivo", "lavorazione", "tech_apparato", "motivo_disdetta", "motivo_sostituzione", "operatore", "promo", "proposta_comm", "tag", "categoria"];

export async function salvaUtente(id: string, nome: string, ruolo: "admin" | "staff", attivo: boolean): Promise<string | null> {
  const { supabase, utente } = await requireAdmin();
  if (id === utente.id) return "Non puoi cambiare il tuo stesso accesso: chiedi a un altro admin.";
  if (!String(nome).trim() || (ruolo !== "admin" && ruolo !== "staff")) return "Scrivi il nome.";
  const { data, error } = await supabase.from("profiles").update({ nome: String(nome).trim().slice(0, 60), ruolo, attivo: attivo === true }).eq("id", id).select("id");
  if (error) return error.message.includes("almeno un admin") ? "Deve restare almeno un admin attivo." : RIPROVA;
  if (!data.length) return RIPROVA;
  revalidatePath("/impostazioni");
  return null;
}

export type Opzione = { id: number; lista: string; valore: string; ordine: number; attivo: boolean; escludi_cassa: boolean; escludi_saldo: boolean };
export async function salvaOpzione(o: Omit<Opzione, "id"> & { id: number | null }): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const valore = String(o.valore).trim().slice(0, 60);
  if (!valore || !LISTE.includes(o.lista)) return "Scrivi il testo della voce.";
  const tag = o.lista === "tag";
  const valori = { lista: o.lista, valore, ordine: Math.trunc(Number(o.ordine)) || 0, attivo: o.attivo === true, escludi_cassa: tag && o.escludi_cassa === true, escludi_saldo: tag && o.escludi_saldo === true };
  const { error } = o.id === null ? await supabase.from("opzioni").insert(valori) : await supabase.from("opzioni").update(valori).eq("id", o.id);
  if (error) return error.code === "23505" ? "Questa voce esiste già." : RIPROVA;
  revalidatePath("/impostazioni");
  return null;
}

export async function salvaParametro(chiave: string, valore: number): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (typeof valore !== "number" || !Number.isFinite(valore) || valore < 0 || valore > 100000) return "Scrivi un numero valido.";
  const { data, error } = await supabase.from("parametri").update({ valore }).eq("chiave", chiave).select("chiave");
  if (error || !data?.length) return RIPROVA;
  revalidatePath("/impostazioni");
  return null;
}

export async function salvaOreCodice(codice: string, ore: number): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (typeof ore !== "number" || !Number.isFinite(ore) || ore < 0 || ore > 24) return "Le ore vanno da 0 a 24.";
  const { data, error } = await supabase.from("turni_codici").update({ ore }).eq("codice", codice).select("codice");
  if (error || !data?.length) return RIPROVA;
  revalidatePath("/impostazioni");
  return null;
}

export async function pulisciRegistro(giorni: number): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!Number.isInteger(giorni) || giorni < 30) return "Si possono cancellare solo voci più vecchie di 30 giorni.";
  const { error } = await supabase.rpc("pulisci_registro", { giorni });
  if (error) return "Pulizia non riuscita. Riprova.";
  revalidatePath("/impostazioni/registro");
  return null;
}
