import { Sidebar } from "@/components/Sidebar";
import { Avvisi } from "@/components/ui/Avvisi";
import { Offline } from "@/components/ui/Offline";
import { Sezione } from "@/components/ui/Sezione";
import { ChiediBar } from "@/features/dati/components/ChiediBar";
import { requireStaff } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { utente } = await requireStaff();
  return (
    <>
      <Sidebar nome={utente.nome} ruolo={utente.ruolo} />
      <Sezione>
        <Offline />
        <ChiediBar />
        {children}
      </Sezione>
      <Avvisi />
    </>
  );
}
