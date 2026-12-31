import { Suspense } from "react";
import { DashboardView } from "@/features/dashboard/components/DashboardView";
import { riepilogo } from "@/features/dashboard/queries";
import { VisteFissate } from "@/features/dati/components/VisteFissate";
import { requireStaff } from "@/lib/auth";
import { oggi } from "@/lib/date";

export default async function Dashboard() {
  const { supabase, utente } = await requireStaff();
  const r = await riepilogo(supabase);
  const ora = Number(new Intl.DateTimeFormat("it-IT", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Rome" }).format(new Date()));
  return (
    <DashboardView r={r} oggi={oggi()} nome={utente.nome} ora={ora}>
      <Suspense fallback={<div className="pannello h-28 motion-safe:animate-pulse" />}>
        <VisteFissate db={supabase} utente={utente} />
      </Suspense>
    </DashboardView>
  );
}
