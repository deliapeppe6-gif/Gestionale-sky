import { Sidebar } from "@/components/Sidebar";
import { ChiediBar } from "@/features/dati/components/ChiediBar";
import { requireStaff } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { utente } = await requireStaff();
  return (
    <>
      <Sidebar nome={utente.nome} ruolo={utente.ruolo} />
      <main className="p-4 md:ml-56 md:p-6">
        <ChiediBar />
        {children}
      </main>
    </>
  );
}
