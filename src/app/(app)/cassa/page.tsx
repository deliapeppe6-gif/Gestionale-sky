import { requireStaff } from "@/lib/auth";
import { meseCorrente, meseValido, oggi } from "@/lib/date";
import { CassaView } from "@/features/cassa/components/CassaView";
import { chiusureDelMese, contestoCassa } from "@/features/cassa/queries";

export default async function Cassa({ searchParams }: { searchParams: Promise<{ mese?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : meseCorrente();
  const giorno = oggi();
  const { supabase, utente } = await requireStaff();
  const [righe, contesto] = await Promise.all([chiusureDelMese(supabase, mese), contestoCassa(supabase, giorno)]);

  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Chiusure cassa</h1>
      <CassaView key={mese} righe={righe} mese={mese} oggi={giorno} admin={utente.ruolo === "admin"} {...contesto} />
    </>
  );
}
