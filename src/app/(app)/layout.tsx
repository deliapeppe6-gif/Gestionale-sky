import { Guscio } from "@/components/Guscio";
import { leggiNegozio } from "@/features/impostazioni/model";
import { Preferenze } from "@/features/preferenze/Contesto";
import { leggiPreferenze } from "@/features/preferenze/model";
import { requireStaff } from "@/lib/auth";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { supabase, utente } = await requireStaff();
  const [pref, permessi, negozio] = await Promise.all([
    supabase.from("preferenze").select("dati").eq("utente", utente.id).maybeSingle(), supabase.from("permessi").select("chiave, concesso"),
    supabase.from("impostazioni").select("valore").eq("chiave", "negozio").maybeSingle(),
  ]);
  return (
    <Preferenze iniziali={leggiPreferenze(pref.data?.dati)} utente={{ id: utente.id, nome: utente.nome, ruolo: utente.ruolo }}
      permessi={Object.fromEntries((permessi.data ?? []).map((p) => [String(p.chiave), Boolean(p.concesso)]))}>
      <Guscio negozio={leggiNegozio(negozio.data?.valore).nome}>{children}</Guscio>
    </Preferenze>
  );
}
