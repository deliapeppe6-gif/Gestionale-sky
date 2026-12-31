import { COLONNE_GARA, righeGara } from "@/features/gare/model";
import { garaDelMese } from "@/features/gare/queries";
import { requireStaff } from "@/lib/auth";
import { meseValido } from "@/lib/date";
import { rispostaFile } from "@/lib/file";

export async function GET(request: Request) {
  const { supabase } = await requireStaff();
  const p = new URL(request.url).searchParams;
  const mese = p.get("mese");
  if (!meseValido(mese)) return new Response("Mese non valido", { status: 400 });
  const dati = await garaDelMese(supabase, mese);
  if (!dati) return new Response("Nessuna gara in questo mese", { status: 404 });
  return rispostaFile(supabase, "gare", `gara-${mese}`, COLONNE_GARA, righeGara(dati.voci, dati.inserimenti), p.get("formato"));
}
