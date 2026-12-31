"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireStaff } from "@/lib/auth";
import type { Reso } from "./columns";
import { leggiReso } from "./schema";
import { eStato, prossimi, serveMotivo, STATI, type Stato } from "./stati";

export type Esito = { ok?: string; errore?: string; n: number };
const CAMBIATO = "Un collega ha appena modificato questo reso. L'elenco è stato aggiornato: riprova.";
const aggiorna = () => { revalidatePath("/resi"); revalidatePath("/"); };

export async function salvaReso(prima: Esito, form: FormData): Promise<Esito> {
  const { supabase } = await requireStaff();
  const letto = leggiReso(form);
  if ("errore" in letto) return { errore: letto.errore, n: prima.n };

  const id = String(form.get("id") ?? "");
  const { data, error } = id
    ? await supabase.from("resi").update(letto.valori).eq("id", id).eq("updated_at", String(form.get("updated_at"))).select("id")
    : await supabase.from("resi").insert(letto.valori).select("id");
  if (error) return { errore: "Salvataggio non riuscito. Controlla la connessione e riprova.", n: prima.n };
  aggiorna();
  if (!data?.length) return { errore: CAMBIATO, n: prima.n };
  return { ok: id ? "Modifica salvata" : `Salvato il cliente ${letto.valori.cod_clt}`, n: prima.n + 1 };
}

/** `da` è lo stato che l'utente vedeva: se nel frattempo è cambiato, non si sovrascrive. */
export async function cambiaStato(id: string, da: Stato, a: Stato, motivo: string): Promise<string | null> {
  const { supabase } = await requireStaff();
  if (!eStato(da) || !eStato(a) || !prossimi(da).includes(a)) return "Passaggio di stato non consentito.";
  const testo = String(motivo ?? "").trim().slice(0, 300);
  if (serveMotivo(da, a) && !testo) return `Scrivi il motivo per passare a "${STATI[a].testo}".`;
  const { data, error } = await supabase.from("resi").update({ stato: a, motivo_stato: testo || null })
    .eq("id", id).eq("stato", da).select("id");
  if (error) return "Cambio di stato non riuscito. Riprova.";
  aggiorna();
  return data.length ? null : CAMBIATO;
}

export type Evento = { da: Stato | null; a: Stato; motivo: string | null; quando: string; autore: string };
export type Dettaglio = { eventi: Evento[]; altri: Pick<Reso, "id" | "data" | "cod_clt" | "motivo" | "stato">[]; doppioni: { cod_clt: string | null; nome: string }[] };

export async function dettaglioReso(id: string, clienteId: string | null): Promise<Dettaglio | null> {
  const { supabase } = await requireStaff();
  const [eventi, altri, scheda] = await Promise.all([
    supabase.from("resi_eventi").select("da, a, motivo, quando, profiles(nome)").eq("reso_id", id).order("quando", { ascending: false }),
    clienteId ? supabase.from("resi").select("id, data, cod_clt, motivo, stato").eq("cliente_id", clienteId).neq("id", id)
      .order("data", { ascending: false }).limit(10) : { data: [], error: null },
    clienteId ? supabase.from("clienti").select("cod_fiscale, partita_iva, telefono").eq("id", clienteId).maybeSingle() : { data: null, error: null },
  ]);
  if (eventi.error || altri.error || scheda.error) return null;

  const c = scheda.data;
  const uguali = c ? (["cod_fiscale", "partita_iva", "telefono"] as const).filter((k) => c[k]) : [];
  const trovati = await Promise.all(uguali.map((k) =>
    supabase.from("clienti").select("id, cod_clt, nome").eq(k, c![k]).neq("id", clienteId!).limit(5)));
  const doppioni = new Map(trovati.flatMap((t) => t.data ?? []).map((d) => [d.id as string, { cod_clt: d.cod_clt as string | null, nome: String(d.nome) }]));

  return {
    eventi: eventi.data.map((e) => ({
      da: e.da, a: e.a, motivo: e.motivo, quando: e.quando,
      autore: (e.profiles as unknown as { nome: string } | null)?.nome ?? "",
    })) as Evento[],
    altri: altri.data as Dettaglio["altri"],
    doppioni: [...doppioni.values()],
  };
}

export async function eliminaReso(id: string): Promise<string | null> {
  const { supabase } = await requireAdmin();
  const { data, error } = await supabase.from("resi").delete().eq("id", id).select("id");
  if (error || !data?.length) return "Eliminazione non riuscita.";
  aggiorna();
  return null;
}
