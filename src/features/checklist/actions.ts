"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { giornoValido } from "@/lib/date";
import { CATEGORIE, RICORRENZE, TIPI, type Scadenza, type VoceCheck } from "./model";

const RIPROVA = "Salvataggio non riuscito. Riprova.";
const aggiorna = () => { revalidatePath("/checklist"); revalidatePath("/"); };

export async function spunta(voce_id: number, data: string, fatta: boolean): Promise<string | null> {
  const { supabase } = await requireStaff();
  if (!giornoValido(data)) return "Data non valida.";
  // se un collega l'ha già spuntata resta il suo nome
  const { error } = fatta
    ? await supabase.from("checklist_spunte").upsert({ voce_id, data }, { onConflict: "voce_id,data", ignoreDuplicates: true })
    : await supabase.from("checklist_spunte").delete().eq("voce_id", voce_id).eq("data", data);
  if (error) return RIPROVA;
  aggiorna();
  return null;
}

export async function salvaVoce(v: Omit<VoceCheck, "id"> & { id: number | null }): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const titolo = String(v.titolo).trim().slice(0, 120);
  if (!titolo || !TIPI.some(([t]) => t === v.tipo)) return "Scrivi il testo della voce.";
  const valori = { tipo: v.tipo, titolo, ordine: Math.trunc(Number(v.ordine)) || 0, attivo: v.attivo === true };
  const { error } = v.id === null ? await supabase.from("checklist_voci").insert(valori) : await supabase.from("checklist_voci").update(valori).eq("id", v.id);
  if (error) return error.code === "23505" ? "Questa voce esiste già." : RIPROVA;
  aggiorna();
  return null;
}

export async function salvaScadenza(s: Scadenza, nuova: boolean): Promise<string | null> {
  const { supabase } = await requireStaff();
  const titolo = String(s.titolo).trim().slice(0, 160);
  if (!titolo) return "Scrivi cosa scade.";
  if (s.scadenza && !giornoValido(s.scadenza)) return "La data non è valida.";
  if (s.ricorrenza && !s.scadenza) return "Per ripetere una scadenza serve la data.";
  if (!CATEGORIE.includes(s.categoria) || (s.ricorrenza && !RICORRENZE.includes(s.ricorrenza))) return "Controlla categoria e ripetizione.";
  if (s.link && !/^https:\/\/\S+$/.test(s.link)) return "Il link deve iniziare con https://";
  const valori = {
    titolo, categoria: s.categoria, scadenza: s.scadenza || null, priorita: ["ALTA", "NORMALE", "BASSA"].includes(s.priorita) ? s.priorita : "NORMALE",
    assegnato_a: s.assegnato_a || null, ricorrenza: s.ricorrenza || null, note: s.note?.trim().slice(0, 1000) || null, link: s.link?.slice(0, 500) || null,
  };
  const { data, error } = nuova ? await supabase.from("promemoria").insert(valori).select("id")
    : await supabase.from("promemoria").update(valori).eq("id", s.id).eq("updated_at", s.updated_at).select("id");
  if (error) return RIPROVA;
  aggiorna();
  return data.length ? null : "Un collega ha appena modificato questa scadenza. Riaprila e riprova.";
}

export async function completa(id: string, fatta: boolean): Promise<string | null> {
  const { supabase } = await requireStaff();
  const { error } = await supabase.rpc("completa_scadenza", { quale: id, fatta: fatta === true });
  if (error) return RIPROVA;
  aggiorna();
  return null;
}

export async function eliminaScadenza(id: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("promemoria").delete().eq("id", id).select("id");
  if (error || !data?.length) return "Eliminazione non riuscita.";
  aggiorna();
  return null;
}
