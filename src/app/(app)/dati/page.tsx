import { requireStaff } from "@/lib/auth";
import { DatiView } from "@/features/dati/components/DatiView";
import { elencoViste } from "@/features/dati/viste";

export default async function Dati({ searchParams }: { searchParams: Promise<{ vista?: string }> }) {
  const { vista } = await searchParams;
  const { supabase, utente } = await requireStaff();
  const viste = await elencoViste(supabase, utente);
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Chiedi ai dati</h1>
      <DatiView key={vista ?? ""} viste={viste} admin={utente.ruolo === "admin"} iniziale={viste.find((v) => v.id === vista) ?? null} />
    </>
  );
}
