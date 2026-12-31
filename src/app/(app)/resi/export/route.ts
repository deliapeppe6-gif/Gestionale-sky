import { requireStaff } from "@/lib/auth";
import { giornoValido, meseValido } from "@/lib/date";
import { toCsv, toXlsx } from "@/lib/export";
import { COLONNE_RESI } from "@/features/resi/columns";
import { filtraResi } from "@/features/resi/filtro";
import { elencoResi } from "@/features/resi/queries";

// POST: il testo cercato non finisce nell'indirizzo né nei log
export async function POST(request: Request) {
  const { supabase } = await requireStaff();
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Non consentito", { status: 403 });

  const form = await request.formData();
  const testo = (k: string) => String(form.get(k) ?? "");
  const mese = testo("mese");
  if (!meseValido(mese)) return new Response("Mese non valido", { status: 400 });
  const giorno = giornoValido(testo("giorno")) ? testo("giorno") : undefined;

  const righe = filtraResi(await elencoResi(supabase, mese, giorno), testo("cerca"), testo("operatore"));
  const xlsx = testo("formato") === "xlsx";
  const corpo = xlsx ? await toXlsx("Giornaliero", COLONNE_RESI, righe) : toCsv(COLONNE_RESI, righe);

  return new Response(corpo as BodyInit, {
    headers: {
      "Content-Type": xlsx ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="giornaliero-${giorno ?? mese}.${xlsx ? "xlsx" : "csv"}"`,
      "Cache-Control": "no-store",
    },
  });
}
