import { requireStaff } from "@/lib/auth";
import { meseValido } from "@/lib/date";
import { rispostaFile } from "@/lib/file";
import { COLONNE_CASSA } from "@/features/cassa/model";
import { chiusureDelMese } from "@/features/cassa/queries";

export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const mese = new URL(request.url).searchParams.get("mese");
  if (!meseValido(mese)) return new Response("Mese non valido", { status: 400 });
  const righe = await chiusureDelMese(supabase, mese);
  return rispostaFile(supabase, "cassa", `cassa-${mese}`, COLONNE_CASSA, [...righe].reverse(), "csv");
}
