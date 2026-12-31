import { requireStaff } from "@/lib/auth";
import { meseValido, oggi } from "@/lib/date";
import { rispostaFile } from "@/lib/file";
import { COLONNE_RESI } from "@/features/resi/columns";
import { filtraResi } from "@/features/resi/filtro";
import { elencoResi, giorniFermo } from "@/features/resi/queries";

// POST: il testo cercato non finisce nell'indirizzo né nei log
export async function POST(request: Request) {
  const { supabase } = await requireStaff();
  if (request.headers.get("sec-fetch-site") === "cross-site") return new Response("Non consentito", { status: 403 });
  const form = await request.formData();
  const testo = (k: string) => String(form.get(k) ?? "");
  const mese = meseValido(testo("mese")) ? testo("mese") : null;

  const [tutti, fermo] = await Promise.all([elencoResi(supabase, mese), giorniFermo(supabase)]);
  const righe = filtraResi(tutti, { cerca: testo("cerca"), operatore: testo("operatore"), stato: testo("stato"), fermi: testo("fermi") === "1" }, fermo);
  return rispostaFile(supabase, "resi", mese ? `resi-${mese}` : `resi-in-corso-${oggi()}`, COLONNE_RESI, righe, testo("formato"));
}
