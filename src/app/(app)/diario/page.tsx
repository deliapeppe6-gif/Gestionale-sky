import { requireStaff } from "@/lib/auth";
import { meseCorrente, meseValido, oggi } from "@/lib/date";
import { DiarioView } from "@/features/diario/components/DiarioView";
import { opzioniDiario, righeDelMese, saldoPrecedente } from "@/features/diario/queries";

export default async function Diario({ searchParams }: { searchParams: Promise<{ mese?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : meseCorrente();
  const giorno = oggi();
  const { supabase, utente } = await requireStaff();
  const [righe, opzioni, saldo] = await Promise.all([
    righeDelMese(supabase, mese), opzioniDiario(supabase), saldoPrecedente(supabase, mese),
  ]);

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Vendite e ricariche</h1>
      <DiarioView key={`${mese}|${giorno}`} righe={righe} opzioni={opzioni} mese={mese} oggi={giorno} io={utente.nome}
        saldoPrecedente={saldo} admin={utente.ruolo === "admin"} />
    </>
  );
}
