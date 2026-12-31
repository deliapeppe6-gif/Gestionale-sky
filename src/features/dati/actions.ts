"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/auth";
import { oggi } from "@/lib/date";
import { aiAttiva, interpretaConAI } from "./ai";
import { FONTI, validaPiano, type NomeFonte, type Piano } from "./catalogo";
import { esegui, type Risultato } from "./esegui";
import { conTesto, interpretaConRegole } from "./regole";

export type Risposta = { piano: Piano; risultato: Risultato; avviso: string | null } | { errore: string };

export async function chiedi(domanda: string, contesto: string | null): Promise<Risposta> {
  const { supabase, utente } = await requireStaff();
  const testo = String(domanda).trim().slice(0, 300);
  if (!testo) return { errore: "Scrivi una domanda." };
  const qui = FONTI.find((f) => f === contesto) ?? null;

  const regole = interpretaConRegole(testo, qui as NomeFonte | null, oggi());
  const capita = regole.fonteCerta && !regole.ignote.length;
  let piano = !capita ? await interpretaConAI(testo, utente.ruolo, oggi(), qui) : null;
  let avviso: string | null = null;
  if (!piano) {
    piano = validaPiano(conTesto(regole), utente.ruolo);
    if (!regole.fonteCerta) avviso = "Non era chiaro dove cercare: ho usato i Resi. Puoi cambiare i dati qui sopra.";
    else if (regole.ignote.length)
      avviso = `${aiAttiva() ? "L'AI non ha risposto con un filtro valido. " : ""}Ho cercato come testo: ${regole.ignote.join(" ")}. Controlla i filtri.`;
  }
  if (!piano) return { errore: "Non ho capito la domanda. Prova a riscriverla o scegli i filtri a mano." };
  try {
    return { piano, risultato: await esegui(supabase, piano), avviso };
  } catch {
    return { errore: "Lettura dei dati non riuscita. Riprova." };
  }
}

export async function leggi(ricevuto: Piano, da: number): Promise<Risultato | null> {
  const { supabase, utente } = await requireStaff();
  const piano = validaPiano(ricevuto, utente.ruolo);
  if (!piano || !Number.isInteger(da) || da < 0) return null;
  return esegui(supabase, piano, da).catch(() => null);
}

const aggiorna = () => { revalidatePath("/dati"); revalidatePath("/"); };

export async function salvaVista(nome: string, ricevuto: Piano, condivisa: boolean): Promise<string | null> {
  const { supabase, utente } = await requireStaff();
  const piano = validaPiano(ricevuto, utente.ruolo);
  const pulito = String(nome).trim().slice(0, 60);
  if (!piano || !pulito) return "Dai un nome alla vista.";
  const { error } = await supabase.from("viste").insert({ nome: pulito, piano, condivisa: condivisa === true });
  if (error) return "Vista non salvata. Riprova.";
  aggiorna();
  return null;
}

export async function fissaVista(id: string, fissata: boolean): Promise<string | null> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.from("viste").update({ fissata: fissata === true }).eq("id", id).select("id");
  if (error || !data?.length) return "Modifica non riuscita.";
  aggiorna();
  return null;
}

export async function eliminaVista(id: string): Promise<string | null> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.from("viste").delete().eq("id", id).select("id");
  if (error || !data?.length) return "Eliminazione non riuscita.";
  aggiorna();
  return null;
}
