import { redirect } from "next/navigation";
import { Suspense } from "react";
import { diagnosi } from "@/features/assistente/diagnosi";
import { DashboardView } from "@/features/dashboard/components/DashboardView";
import { riepilogo } from "@/features/dashboard/queries";
import { VisteFissate } from "@/features/dati/components/VisteFissate";
import { leggiPreferenze } from "@/features/preferenze/model";
import { requireStaff } from "@/lib/auth";
import { oggi } from "@/lib/date";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ avvio?: string }> }) {
  const { avvio } = await searchParams;
  const { supabase, utente } = await requireStaff();
  if (avvio) { // aperta dall'icona sulla Home: si va alla pagina iniziale scelta
    const { data } = await supabase.from("preferenze").select("dati").eq("utente", utente.id).maybeSingle();
    const { iniziale } = leggiPreferenze(data?.dati);
    redirect(iniziale);
  }
  const [r, problemi] = await Promise.all([riepilogo(supabase), diagnosi(supabase).catch(() => null)]);
  const ora = Number(new Intl.DateTimeFormat("it-IT", { hour: "2-digit", hourCycle: "h23", timeZone: "Europe/Rome" }).format(new Date()));
  return (
    <DashboardView r={r} problemi={problemi} oggi={oggi()} ora={ora}>
      <Suspense fallback={<div className="pannello h-28 motion-safe:animate-pulse" />}><VisteFissate db={supabase} utente={utente} /></Suspense>
    </DashboardView>
  );
}
