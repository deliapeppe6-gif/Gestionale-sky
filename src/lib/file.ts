import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { toCsv, toXlsx, type Colonna } from "@/lib/export";

/** Prepara il file e scrive nel registro chi ha esportato cosa. Senza registro non si esporta. */
export async function rispostaFile<T>(db: Awaited<ReturnType<typeof createClient>>, sezione: string, nome: string,
  colonne: Colonna<T>[], righe: T[], formato: string | null) {
  const { error } = await db.rpc("registra_export", { sezione, dettaglio: nome, righe: righe.length });
  if (error) return new Response("Esportazione non riuscita. Riprova.", { status: 500 });
  const xlsx = formato === "xlsx";
  const corpo = xlsx ? await toXlsx(sezione, colonne, righe) : toCsv(colonne, righe);
  return new Response(corpo as BodyInit, {
    headers: {
      "Content-Type": xlsx ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${nome}.${xlsx ? "xlsx" : "csv"}"`,
      "Cache-Control": "no-store",
    },
  });
}
