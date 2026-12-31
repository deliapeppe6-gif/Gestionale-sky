import { requireStaff } from "@/lib/auth";
import { oggi } from "@/lib/date";
import { toCsv, toXlsx, type Colonna } from "@/lib/export";
import { validaPiano } from "@/features/dati/catalogo";
import { esegui, type Riga } from "@/features/dati/esegui";

export async function POST(request: Request) {
  const { supabase, utente } = await requireStaff();
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Non consentito", { status: 403 });

  const form = await request.formData();
  let letto: unknown = null;
  try { letto = JSON.parse(String(form.get("piano"))); } catch { /* gestito sotto */ }
  const piano = validaPiano(letto, utente.ruolo);
  if (!piano) return new Response("Filtri non validi", { status: 400 });

  const r = await esegui(supabase, piano, 0, true);
  if (r.parziale) return new Response("Troppe righe da esportare (oltre 20.000). Restringi il periodo.", { status: 413 });
  const colonne: Colonna<Riga>[] = r.colonne.map(({ chiave, col }) => ({
    titolo: col.titolo,
    valore: (riga) => {
      const v = riga[chiave];
      if (v === null || v === undefined) return "";
      if (col.tipo === "numero") return Number(v);
      return typeof v === "boolean" ? (v ? "Sì" : "No") : String(v);
    },
  }));
  const xlsx = form.get("formato") === "xlsx";
  const corpo = xlsx ? await toXlsx("Dati", colonne, r.righe) : toCsv(colonne, r.righe);
  return new Response(corpo as BodyInit, {
    headers: {
      "Content-Type": xlsx ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${piano.fonte}-${oggi()}.${xlsx ? "xlsx" : "csv"}"`,
      "Cache-Control": "no-store",
    },
  });
}
