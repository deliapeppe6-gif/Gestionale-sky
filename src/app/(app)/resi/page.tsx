import { Titolo } from "@/components/ui/Sezione";
import { requireStaff } from "@/lib/auth";
import { meseValido, oggi } from "@/lib/date";
import { elencoResi, giorniFermo, opzioniResi } from "@/features/resi/queries";
import { ResiView } from "@/features/resi/components/ResiView";

export default async function Resi({ searchParams }: { searchParams: Promise<{ mese?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : null;
  const { supabase, utente } = await requireStaff();
  const [righe, opzioni, fermo] = await Promise.all([elencoResi(supabase, mese), opzioniResi(supabase), giorniFermo(supabase)]);

  return (
    <>
      <Titolo testo="Resi / SOST" />
      <ResiView key={mese ?? ""} righe={righe} opzioni={opzioni} oggi={oggi()} mese={mese} giorniFermo={fermo} admin={utente.ruolo === "admin"} />
    </>
  );
}
