import { SceltaMese } from "@/components/ui/SceltaMese";
import { TurniView } from "@/features/turni/components/TurniView";
import { giorniGriglia, type Codice, type Persona, type Turno } from "@/features/turni/model";
import { requireStaff } from "@/lib/auth";
import { limitiMese, meseCorrente, meseValido, nomeMese, oggi } from "@/lib/date";

export default async function Turni({ searchParams }: { searchParams: Promise<{ mese?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : meseCorrente();
  const { inizio, fineEsclusa } = limitiMese(mese);
  const giorni = giorniGriglia(inizio, fineEsclusa);
  const { supabase, utente } = await requireStaff();
  const [persone, turni, codici, stato, minimo] = await Promise.all([
    supabase.from("profiles").select("id, nome").eq("attivo", true).order("nome"),
    supabase.from("turni").select("data, profile_id, codice, note").gte("data", giorni[0]).lte("data", giorni[giorni.length - 1]),
    supabase.from("turni_codici").select("codice, nome, ore, lavoro").order("ordine"),
    supabase.from("turni_mesi").select("pubblicato, bloccato").eq("mese", inizio).maybeSingle(),
    supabase.from("parametri").select("valore").eq("chiave", "copertura_minima").maybeSingle(),
  ]);
  if (persone.error || turni.error || codici.error || stato.error || minimo.error) throw new Error("Lettura dei turni non riuscita.");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">Turni di {nomeMese(mese)}</h1><SceltaMese percorso="/turni" mese={mese} /></div>
      <TurniView key={mese} giorni={giorni} mese={mese} oggi={oggi()} persone={persone.data as Persona[]} turni={turni.data as Turno[]}
        codici={codici.data.map((c) => ({ ...c, ore: Number(c.ore) })) as Codice[]} minimo={Number(minimo.data?.valore ?? 1)}
        pubblicato={Boolean(stato.data?.pubblicato)} bloccato={Boolean(stato.data?.bloccato)} admin={utente.ruolo === "admin"} io={utente.id} />
    </div>
  );
}
