import { Titolo } from "@/components/ui/Sezione";
import { ChecklistView } from "@/features/checklist/components/ChecklistView";
import type { Scadenza, VoceCheck } from "@/features/checklist/model";
import { requireStaff } from "@/lib/auth";
import { giornoValido, oggi, spostaGiorni } from "@/lib/date";

export default async function Checklist({ searchParams }: { searchParams: Promise<{ giorno?: string; nuova?: string }> }) {
  const p = await searchParams;
  const adesso = oggi();
  const giorno = giornoValido(p.giorno) && p.giorno <= adesso ? p.giorno : adesso;
  const { supabase, utente } = await requireStaff();
  const campi = "id, categoria, titolo, scadenza, fatto_il, priorita, assegnato_a, ricorrenza, note, link, updated_at";
  const [voci, spunte, aperte, fatte, persone, avviso] = await Promise.all([
    supabase.from("checklist_voci").select("id, tipo, titolo, ordine, attivo").order("ordine").order("id"),
    supabase.from("checklist_spunte").select("voce_id, fatto_il, profiles(nome)").eq("data", giorno),
    supabase.from("promemoria").select(campi).is("fatto_il", null).order("scadenza").limit(500),
    supabase.from("promemoria").select(campi).not("fatto_il", "is", null).order("fatto_il", { ascending: false }).limit(100),
    supabase.from("profiles").select("id, nome").eq("attivo", true).order("nome"),
    supabase.from("parametri").select("valore").eq("chiave", "giorni_avviso_scadenze").maybeSingle(),
  ]);
  if (voci.error || spunte.error || aperte.error || fatte.error || persone.error || avviso.error) throw new Error("Lettura della checklist non riuscita.");

  return (
    <>
      <Titolo testo="Checklist e scadenze" />
      <ChecklistView key={`${giorno}|${p.nuova}`} nuova={p.nuova === "1"} giorno={giorno} oggi={adesso} limite={spostaGiorni(adesso, Number(avviso.data?.valore ?? 7))} voci={voci.data as VoceCheck[]}
        spunte={spunte.data.map((s) => ({ voce_id: Number(s.voce_id), fatto_il: String(s.fatto_il), autore: (s.profiles as unknown as { nome: string } | null)?.nome ?? "" }))}
        scadenze={[...aperte.data, ...fatte.data] as Scadenza[]} persone={persone.data as { id: string; nome: string }[]} io={utente.nome} admin={utente.ruolo === "admin"} />
    </>
  );
}
