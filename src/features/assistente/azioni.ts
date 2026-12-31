"use server";

import { completa, salvaScadenza } from "@/features/checklist/actions";
import { salvaVista } from "@/features/dati/actions";
import { salvaRiga } from "@/features/diario/actions";
import { cambiaStato } from "@/features/resi/actions";
import { eStato, type Stato } from "@/features/resi/stati";
import { segnaTurno } from "@/features/turni/actions";
import { requireStaff } from "@/lib/auth";
import type { Azione } from "./tipi";

const uuid = (x: unknown): x is string => typeof x === "string" && /^[0-9a-f-]{36}$/.test(x);

/** Esegue un'azione già confermata a schermo. Usa le stesse funzioni dei pulsanti, quindi stessi controlli e stessi permessi.
 *  Restituisce quante cose sono riuscite: se qualcosa fallisce lo si dice, non lo si nasconde. */
export async function eseguiAzione(a: Azione): Promise<{ fatto: string; errore: string | null }> {
  const { supabase } = await requireStaff();
  const molti = async <T,>(voci: T[], f: (v: T) => Promise<string | null>, nome: string) => {
    let ok = 0;
    let errore: string | null = null;
    for (const v of voci) { const e = await f(v); if (e) errore ??= e; else ok++; }
    return { fatto: `${nome}: ${ok} su ${voci.length}`, errore };
  };
  switch (a.tipo) {
    case "stato_resi": {
      const ids = Array.isArray(a.ids) ? a.ids.filter(uuid).slice(0, 50) : [];
      if (!ids.length || !eStato(a.stato)) return { fatto: "", errore: "Azione non valida." };
      const { data, error } = await supabase.from("resi").select("id, stato").in("id", ids);
      if (error) return { fatto: "", errore: "Lettura dei resi non riuscita." };
      return molti((data as { id: string; stato: Stato }[]).filter((r) => r.stato !== a.stato), (r) => cambiaStato(r.id, r.stato, a.stato, a.motivo), "Resi aggiornati");
    }
    case "crea_scadenza": {
      const errore = await salvaScadenza({ id: "", categoria: a.categoria, titolo: a.titolo, scadenza: a.scadenza, fatto_il: null, priorita: a.priorita, assegnato_a: null, ricorrenza: null, note: a.note, link: null, updated_at: "" }, true);
      return { fatto: errore ? "" : "Promemoria creato", errore };
    }
    case "completa_scadenze": return molti((Array.isArray(a.ids) ? a.ids : []).filter(uuid).slice(0, 100), (id) => completa(id, true), "Scadenze completate");
    case "registra_vendita": {
      const errore = await salvaRiga({ data: a.data, operatore: a.operatore, tipo: "VENDITA", importo: a.importo, contanti: a.metodo === "CONTANTI" ? a.importo : 0, pos: a.metodo === "POS" ? a.importo : 0,
        cliente: a.cliente, cellulare: a.cellulare, promo_attiva: null, proposta_comm: null, esito: null, tag_id: null, note: null, categoria: "RICARICA", altro_metodo: null }, null);
      return { fatto: errore ? "" : "Vendita registrata", errore };
    }
    case "turni": return molti((Array.isArray(a.voci) ? a.voci : []).slice(0, 100), (v) => segnaTurno(v.data, v.profile_id, v.codice, null), "Turni assegnati");
    case "salva_vista": { const errore = await salvaVista(a.nome, a.piano, false); return { fatto: errore ? "" : "Vista salvata", errore }; }
    default: return { fatto: "", errore: "Azione non riconosciuta." };
  }
}
