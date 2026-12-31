"use server";

import { requireStaff } from "@/lib/auth";

export type Trovato = { tipo: "Cliente" | "Reso" | "Listino" | "Scadenza"; titolo: string; sotto: string; href: string; copia?: string };

/** Ricerca in tutto il gestionale. Ogni lettura passa dalla RLS dell'utente. */
export async function cercaOvunque(testo: string): Promise<Trovato[]> {
  const { supabase } = await requireStaff();
  // % e virgole cambierebbero il significato del filtro
  const t = String(testo).trim().slice(0, 60).replace(/[%,()"\\*]/g, " ").replace(/_/g, "\\_").trim();
  if (t.length < 2) return [];
  const come = (campi: string[]) => campi.map((c) => `${c}.ilike."%${t.replace(/\\/g, "\\\\")}%"`).join(",");
  const [clienti, resi, listino, scadenze] = await Promise.all([
    supabase.from("clienti").select("id, nome, cod_clt, cod_fiscale, partita_iva, telefono").or(come(["nome", "cod_clt", "cod_fiscale", "partita_iva", "telefono"])).limit(6),
    supabase.from("resi").select("id, cod_clt, data, motivo, stato, seriale").or(come(["cod_clt", "seriale", "motivo", "note"])).order("data", { ascending: false }).limit(6),
    supabase.from("listino").select("codice, descrizione, categoria").eq("attivo", true).or(come(["codice", "descrizione", "categoria"])).limit(5),
    supabase.from("promemoria").select("titolo, scadenza").is("fatto_il", null).or(come(["titolo", "note"])).limit(4),
  ]);
  const giorno = (d: string | null) => (d ? d.split("-").reverse().join("/") : "");
  return [
    ...(clienti.data ?? []).map((c): Trovato => ({ tipo: "Cliente", titolo: c.nome || `Cliente ${c.cod_clt ?? ""}`, sotto: [c.cod_clt, c.telefono, c.cod_fiscale ?? c.partita_iva].filter(Boolean).join(", "), href: `/clienti?apri=${c.id}` })),
    ...(resi.data ?? []).map((r): Trovato => ({ tipo: "Reso", titolo: `${r.cod_clt}, ${r.motivo}`, sotto: [giorno(r.data), String(r.stato).toLowerCase().replace("_", " "), r.seriale].filter(Boolean).join(", "), href: `/resi?apri=${r.id}` })),
    ...(listino.data ?? []).map((l): Trovato => ({ tipo: "Listino", titolo: l.codice, sotto: [l.categoria, l.descrizione].filter(Boolean).join(", "), href: "/listino", copia: l.codice })),
    ...(scadenze.data ?? []).map((s): Trovato => ({ tipo: "Scadenza", titolo: s.titolo, sotto: giorno(s.scadenza), href: "/checklist" })),
  ];
}
