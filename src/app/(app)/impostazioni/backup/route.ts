import { requireAdmin } from "@/lib/auth";
import { oggi } from "@/lib/date";

// tabella e colonne che ne ordinano le righe in modo stabile
const TABELLE: [string, string[]][] = [
  ["profiles", ["id"]], ["opzioni", ["id"]], ["parametri", ["chiave"]], ["permessi", ["chiave"]], ["impostazioni", ["chiave"]], ["clienti", ["id"]], ["clienti_codici", ["cod_clt"]], ["resi", ["id"]], ["resi_eventi", ["id"]],
  ["cassa_mesi", ["mese"]], ["chiusure", ["data"]], ["ricariche_mesi", ["mese"]], ["diario", ["id"]], ["gare", ["mese"]], ["gara_soglie", ["mese", "livello"]],
  ["gara_voci", ["id"]], ["gara_inserimenti", ["voce_id", "data", "operatore"]], ["gara_giornaliero", ["data"]], ["listino", ["id"]], ["turni_codici", ["codice"]],
  ["turni_mesi", ["mese"]], ["turni", ["id"]], ["checklist_voci", ["id"]], ["checklist_spunte", ["voce_id", "data"]], ["promemoria", ["id"]], ["viste", ["id"]],
];

export async function GET(request: Request) {
  const { supabase } = await requireAdmin();
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Non consentito", { status: 403 });
  const backup: Record<string, unknown[]> = {};
  let righe = 0;
  for (const [tabella, chiavi] of TABELLE) {
    backup[tabella] = [];
    for (let da = 0; ; da += 1000) {
      let q = supabase.from(tabella).select("*");
      for (const k of chiavi) q = q.order(k);
      const { data, error } = await q.range(da, da + 999);
      // un backup a metà sembrerebbe buono: meglio nessun file
      if (error) return new Response(`Backup non riuscito (${tabella}). Riprova.`, { status: 500 });
      backup[tabella].push(...data);
      righe += data.length;
      if (data.length < 1000) break;
    }
  }
  const { error } = await supabase.rpc("registra_export", { sezione: "backup", dettaglio: "Backup completo", righe });
  if (error) return new Response("Backup non riuscito. Riprova.", { status: 500 });
  return new Response(JSON.stringify({ creato: new Date().toISOString(), ...backup }), {
    headers: { "Content-Type": "application/json", "Content-Disposition": `attachment; filename="backup-${oggi()}.json"`, "Cache-Control": "no-store" },
  });
}
