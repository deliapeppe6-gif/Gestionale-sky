import { Titolo } from "@/components/ui/Sezione";
import { requireStaff } from "@/lib/auth";
import { meseCorrente, meseValido, oggi } from "@/lib/date";
import { DiarioView } from "@/features/diario/components/DiarioView";
import { opzioniDiario, righeDelMese, saldoPrecedente } from "@/features/diario/queries";

export default async function Diario({ searchParams }: { searchParams: Promise<{ mese?: string; prova?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : meseCorrente();
  const giorno = oggi();
  const { supabase, utente } = await requireStaff();
  const [righe, opzioni, saldo] = await Promise.all([
    righeDelMese(supabase, mese), opzioniDiario(supabase), saldoPrecedente(supabase, mese),
  ]);

  return (
    <>
      <Titolo testo="Vendite e ricariche" />
      <DiarioView key={`${mese}|${giorno}|${p.prova}`} prova={p.prova === "1"} righe={righe} opzioni={opzioni} mese={mese} oggi={giorno} io={utente.nome}
        saldoPrecedente={saldo} admin={utente.ruolo === "admin"} />
    </>
  );
}
