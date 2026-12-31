import { requireStaff } from "@/lib/auth";
import { meseValido } from "@/lib/date";
import { toCsv } from "@/lib/export";
import { COLONNE_CASSA } from "@/features/cassa/model";
import { chiusureDelMese } from "@/features/cassa/queries";

export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const mese = new URL(request.url).searchParams.get("mese");
  if (!meseValido(mese)) return new Response("Mese non valido", { status: 400 });
  const righe = await chiusureDelMese(supabase, mese);

  return new Response(toCsv(COLONNE_CASSA, [...righe].reverse()), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="cassa-${mese}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
