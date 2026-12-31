import { Titolo } from "@/components/ui/Sezione";
import { requireStaff } from "@/lib/auth";
import { ClientiView } from "@/features/clienti/components/ClientiView";
import { pianoVuoto } from "@/features/dati/catalogo";
import { esegui } from "@/features/dati/esegui";

export default async function Clienti({ searchParams }: { searchParams: Promise<{ apri?: string; nuovo?: string }> }) {
  const p = await searchParams;
  const apri = /^[0-9a-f-]{36}$/.test(p.apri ?? "") ? p.apri as string : null;
  const { supabase, utente } = await requireStaff();
  const primi = await esegui(supabase, { ...pianoVuoto("clienti"), limite: 60 });
  return (
    <>
      <Titolo testo="Clienti" />
      <ClientiView key={`${apri}|${p.nuovo}`} apri={apri} nuovo={p.nuovo === "1"} primi={primi} admin={utente.ruolo === "admin"} />
    </>
  );
}
