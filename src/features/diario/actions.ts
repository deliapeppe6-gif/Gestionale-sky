"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import { meseValido } from "@/lib/date";
import { valida, type Valori } from "./model";

const RIPROVA = "Salvataggio non riuscito. Controlla la connessione e riprova.";
const GIA_SALVATA = "Questa vendita era già stata salvata. Controlla l'elenco prima di ripeterla.";
const aggiorna = () => { revalidatePath("/diario"); revalidatePath("/"); };

/** `modifica` porta l'ultima versione vista: se nel frattempo un collega ha cambiato la riga non la si sovrascrive. */
export async function salvaRiga(ricevuti: Valori, modifica: { id: string; updated_at: string } | null,
  idNuovo?: string): Promise<string | null> {
  const { supabase } = await requireStaff();
  const letto = valida(ricevuti);
  if ("errore" in letto) return letto.errore;

  if (!modifica) {
    // l'id nasce sull'iPad: se si ripete un invio già arrivato, il database lo riconosce e non crea doppioni
    const riga: Valori & { id?: string } = idNuovo ? { ...letto.valori, id: idNuovo } : letto.valori;
    const { error } = await supabase.from("diario").insert(riga);
    if (error?.code === "23505") {
      aggiorna();
      return GIA_SALVATA;
    }
    if (error) return RIPROVA;
  } else {
    const { data, error } = await supabase.from("diario").update(letto.valori)
      .eq("id", modifica.id).eq("updated_at", modifica.updated_at).select("id");
    if (error) return RIPROVA;
    if (!data.length) {
      aggiorna();
      return "Un collega ha già modificato o eliminato questa riga. Riaprila dall'elenco aggiornato.";
    }
  }
  aggiorna();
  return null;
}

export async function eliminaRiga(id: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("diario").delete().eq("id", id).select("id");
  if (error || !data?.length) return "Eliminazione non riuscita.";
  aggiorna();
  return null;
}

export async function salvaSaldo(mese: string, saldo: number): Promise<string | null> {
  const { supabase } = await requireAdmin();
  if (!meseValido(mese) || !Number.isFinite(saldo) || Math.abs(saldo) > 1_000_000) return "Controlla il saldo.";
  const { error } = await supabase.from("ricariche_mesi").upsert({ mese: `${mese}-01`, saldo_iniziale: saldo });
  if (error) return RIPROVA;
  aggiorna();
  return null;
}
