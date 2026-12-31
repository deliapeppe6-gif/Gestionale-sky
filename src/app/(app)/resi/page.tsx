import { requireStaff } from "@/lib/auth";
import { giornoValido, meseCorrente, meseValido, oggi } from "@/lib/date";
import { elencoResi, opzioniResi } from "@/features/resi/queries";
import { ResiView } from "@/features/resi/components/ResiView";

export default async function Resi({ searchParams }: { searchParams: Promise<{ mese?: string; giorno?: string }> }) {
  const p = await searchParams;
  const giorno = giornoValido(p.giorno) ? p.giorno : "";
  const mese = giorno ? giorno.slice(0, 7) : meseValido(p.mese) ? p.mese : meseCorrente();
  const { supabase, utente } = await requireStaff();
  const [righe, opzioni] = await Promise.all([elencoResi(supabase, mese, giorno || undefined), opzioniResi(supabase)]);

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Giornaliero Resi / SOST</h1>
      <ResiView key={`${mese}|${giorno}`} righe={righe} opzioni={opzioni} oggi={oggi()} mese={mese} giorno={giorno}
        admin={utente.ruolo === "admin"} />
    </>
  );
}
