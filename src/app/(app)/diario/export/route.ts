import { requireStaff } from "@/lib/auth";
import { meseValido } from "@/lib/date";
import { rispostaFile } from "@/lib/file";
import { colonneDiario } from "@/features/diario/model";
import { opzioniDiario, righeDelMese } from "@/features/diario/queries";

export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const p = new URL(request.url).searchParams;
  const mese = p.get("mese");
  if (!meseValido(mese)) return new Response("Mese non valido", { status: 400 });
  const [righe, opzioni] = await Promise.all([righeDelMese(supabase, mese), opzioniDiario(supabase)]);
  return rispostaFile(supabase, "vendite", `vendite-${mese}`, colonneDiario(opzioni.tag), [...righe].reverse(), p.get("formato"));
}
