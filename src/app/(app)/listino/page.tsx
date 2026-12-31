import { Titolo } from "@/components/ui/Sezione";
import { ListinoView } from "@/features/listino/components/ListinoView";
import type { VoceListino } from "@/features/listino/model";
import { requireStaff } from "@/lib/auth";

export default async function Listino() {
  const { supabase, utente } = await requireStaff();
  const righe: VoceListino[] = [];
  for (let da = 0; ; da += 1000) {
    const { data, error } = await supabase.from("listino").select("id, categoria, codice, descrizione, importo, vincoli, attivo")
      .order("categoria").order("ordine").order("id").range(da, da + 999);
    if (error) throw new Error("Lettura del listino non riuscita.");
    righe.push(...data.map((v) => ({ ...v, importo: v.importo === null ? null : Number(v.importo) }) as VoceListino));
    if (data.length < 1000) break;
  }
  return (
    <>
      <Titolo testo="Listino e codici" />
      <ListinoView voci={righe} admin={utente.ruolo === "admin"} />
    </>
  );
}
