import { Titolo } from "@/components/ui/Sezione";
import { requireStaff } from "@/lib/auth";
import { meseValido, oggi } from "@/lib/date";
import type { Reso } from "@/features/resi/columns";
import { elencoResi, giorniFermo, opzioniResi } from "@/features/resi/queries";
import { ResiView } from "@/features/resi/components/ResiView";

export default async function Resi({ searchParams }: { searchParams: Promise<{ mese?: string; apri?: string; nuovo?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : null;
  const { supabase, utente } = await requireStaff();
  const [righe, opzioni, fermo] = await Promise.all([elencoResi(supabase, mese), opzioniResi(supabase), giorniFermo(supabase)]);

  // dalla ricerca si può aprire anche un reso già chiuso, che non è nell'elenco
  const apri = /^[0-9a-f-]{36}$/.test(p.apri ?? "") ? p.apri as string : null;
  if (apri && !righe.some((r) => r.id === apri)) {
    const { data } = await supabase.from("q_resi").select("*").eq("id", apri).maybeSingle();
    if (data) righe.push(data as Reso);
  }

  return (
    <>
      <Titolo testo="Resi / SOST" />
      <ResiView key={`${mese}|${apri}|${p.nuovo}`} apri={apri} nuovo={p.nuovo === "1"} righe={righe} opzioni={opzioni} oggi={oggi()} mese={mese} giorniFermo={fermo} admin={utente.ruolo === "admin"} />
    </>
  );
}
