"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { leggiConfig } from "@/features/assistente/tipi";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { AVVISI, leggiConservazione, leggiNegozio, type Codice } from "./model";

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

export async function pulisciRegistro(giorni: number): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!Number.isInteger(giorni) || giorni < 30) return "Si possono cancellare solo voci più vecchie di 30 giorni.";
  const { error } = await supabase.rpc("pulisci_registro", { giorni });
  if (error) return "Pulizia non riuscita. Riprova.";
  revalidatePath("/impostazioni/registro");
  return null;
}

/** Sposta una voce prima o dopo la vicina, riscrivendo l'ordine dell'elenco. */
export async function ordinaOpzioni(ids: number[]): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!Array.isArray(ids) || ids.length > 300 || !ids.every(Number.isInteger)) return "Ordine non valido.";
  const esiti = await Promise.all(ids.map((id, i) => supabase.from("opzioni").update({ ordine: i + 1 }).eq("id", id)));
  revalidatePath("/impostazioni");
  return esiti.some((e) => e.error) ? RIPROVA : null;
}

export async function salvaCodiceTurno(c: Codice, nuovo: boolean): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const codice = String(c.codice).trim().toUpperCase();
  const nome = String(c.nome).trim().slice(0, 40);
  if (!/^[A-Z]{1,3}$/.test(codice)) return "Il codice ha da una a tre lettere.";
  if (!nome) return "Scrivi il nome del turno.";
  if (typeof c.ore !== "number" || !Number.isFinite(c.ore) || c.ore < 0 || c.ore > 24) return "Le ore vanno da 0 a 24.";
  const valori = { nome, ore: c.ore, lavoro: c.lavoro === true };
  const { error } = nuovo ? await supabase.from("turni_codici").insert({ codice, ...valori, ordine: 50 }) : await supabase.from("turni_codici").update(valori).eq("codice", codice);
  if (error) return error.code === "23505" ? "Questo codice esiste già." : RIPROVA;
  revalidatePath("/impostazioni");
  revalidatePath("/turni");
  return null;
}

export async function salvaPermesso(chiave: string, concesso: boolean): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("permessi").update({ concesso: concesso === true }).eq("chiave", chiave).select("chiave");
  if (error || !data?.length) return RIPROVA;
  revalidatePath("/", "layout");
  return null;
}

/** Impostazioni del negozio: ogni gruppo viene ripulito prima di essere scritto. */
export async function salvaGruppo(chiave: "negozio" | "avvisi" | "assistente" | "conservazione", valore: unknown): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const pulito = chiave === "negozio" ? leggiNegozio(valore) : chiave === "assistente" ? leggiConfig(valore) : chiave === "conservazione" ? leggiConservazione(valore)
    : chiave === "avvisi" ? Object.fromEntries(Object.keys(AVVISI).map((k) => [k, (valore as Record<string, unknown> | null)?.[k] !== false])) : null;
  if (!pulito) return "Impostazione non riconosciuta.";
  const { error } = await supabase.from("impostazioni").upsert({ chiave, valore: pulito });
  if (error) return RIPROVA;
  revalidatePath("/", "layout");
  return null;
}

/** Con `prova` conta soltanto; altrimenti cancella per sempre i dati personali. */
export async function clientiInattivi(mesi: number, prova: boolean): Promise<{ quanti: number; errore: string | null }> {
  const { supabase } = await requireAdmin();
  if (!Number.isInteger(mesi) || mesi < 6) return { quanti: 0, errore: "Il minimo è 6 mesi." };
  const { data, error } = await supabase.rpc("anonimizza_inattivi", { mesi, prova: prova !== false });
  if (error) return { quanti: 0, errore: "Operazione non riuscita. Riprova." };
  if (prova === false) revalidatePath("/clienti");
  return { quanti: Number(data ?? 0), errore: null };
}

export async function cambiaPassword(attuale: string, nuova: string): Promise<string | null> {
  const { supabase } = await requireStaff();
  if (typeof nuova !== "string" || nuova.length < 10) return "La nuova password deve avere almeno 10 caratteri.";
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  if (!email) return RIPROVA;
  const prova = await supabase.auth.signInWithPassword({ email, password: String(attuale) });
  if (prova.error) return "La password attuale non è corretta.";
  const { error } = await supabase.auth.updateUser({ password: nuova });
  return error ? (error.code === "weak_password" ? "Password troppo debole: allungala o aggiungi numeri e simboli." : error.code === "same_password" ? "La nuova password è uguale a quella attuale." : RIPROVA) : null;
}

export async function esciOvunque() {
  const { supabase } = await requireStaff();
  await supabase.auth.signOut({ scope: "global" });
  redirect("/login");
}
