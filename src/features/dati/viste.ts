import "server-only";
import type { Ruolo } from "@/config/menu";
import { createClient } from "@/lib/supabase/server";
import { validaPiano, type Piano } from "./catalogo";

export type Vista = { id: string; nome: string; piano: Piano; fissata: boolean; condivisa: boolean; mia: boolean };

export async function elencoViste(db: Awaited<ReturnType<typeof createClient>>, utente: { id: string; ruolo: Ruolo }, soloFissate = false) {
  let q = db.from("viste").select("id, nome, piano, fissata, condivisa, created_by").order("nome");
  if (soloFissate) q = q.eq("fissata", true);
  const { data, error } = await q;
  if (error) throw new Error("Lettura delle viste salvate non riuscita.");
  return data.flatMap((v): Vista[] => {
    // una vista salvata prima di una modifica al catalogo può non essere più valida
    const piano = validaPiano(v.piano, utente.ruolo);
    return piano ? [{ id: v.id, nome: v.nome, piano, fissata: v.fissata, condivisa: v.condivisa, mia: v.created_by === utente.id }] : [];
  });
}
