import { Titolo } from "@/components/ui/Sezione";
import { requireStaff } from "@/lib/auth";
import { DatiView } from "@/features/dati/components/DatiView";
import { elencoViste } from "@/features/dati/viste";

export default async function Dati({ searchParams }: { searchParams: Promise<{ vista?: string; da?: string }> }) {
  const { vista, da } = await searchParams;
  const { supabase, utente } = await requireStaff();
  const viste = await elencoViste(supabase, utente);
  return (
    <>
      <Titolo testo="Esplora dati" sotto="Filtri, totali ed esportazioni su tutto l'archivio" />
      <DatiView key={vista ?? ""} daAssistente={da === "assistente"} viste={viste} admin={utente.ruolo === "admin"} iniziale={viste.find((v) => v.id === vista) ?? null} />
    </>
  );
}
