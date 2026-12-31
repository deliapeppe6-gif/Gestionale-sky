import { requireStaff } from "@/lib/auth";
import { ClientiView } from "@/features/clienti/components/ClientiView";
import { pianoVuoto } from "@/features/dati/catalogo";
import { esegui } from "@/features/dati/esegui";

export default async function Clienti() {
  const { supabase, utente } = await requireStaff();
  const primi = await esegui(supabase, { ...pianoVuoto("clienti"), limite: 60 });
  return (
    <>
      <h1 className="mb-4 text-2xl font-bold">Clienti</h1>
      <ClientiView primi={primi} admin={utente.ruolo === "admin"} />
    </>
  );
}
