import { SceltaMese } from "@/components/ui/SceltaMese";
import { opzioniDiario } from "@/features/diario/queries";
import { CopiaGara } from "@/features/gare/components/CopiaGara";
import { GareView } from "@/features/gare/components/GareView";
import { garaDelMese, garaPrecedente } from "@/features/gare/queries";
import { requireStaff } from "@/lib/auth";
import { limitiMese, meseCorrente, meseValido, nomeMese, oggi, spostaGiorni } from "@/lib/date";

export default async function Gare({ searchParams }: { searchParams: Promise<{ mese?: string }> }) {
  const p = await searchParams;
  const mese = meseValido(p.mese) ? p.mese : meseCorrente();
  const { supabase, utente } = await requireStaff();
  const [dati, opzioni] = await Promise.all([garaDelMese(supabase, mese), opzioniDiario(supabase)]);
  const precedente = dati ? null : await garaPrecedente(supabase, mese);
  const ultimo = spostaGiorni(limitiMese(mese).fineEsclusa, -1);
  const giorno = oggi().startsWith(mese) ? oggi() : ultimo;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-bold">Gara di {nomeMese(mese)}</h1>
        <SceltaMese percorso="/gare" mese={mese} />
      </div>
      {dati ? <GareView key={`${mese}|${giorno}`} dati={dati} operatori={opzioni.operatori} giornoIniziale={giorno} ultimoGiorno={ultimo} admin={utente.ruolo === "admin"} />
        : precedente && utente.ruolo === "admin" ? <CopiaGara mese={mese} da={precedente.gara.mese.slice(0, 7)} soglie={precedente.soglie} voci={precedente.voci} />
          : <p className="bg-white p-6">La gara di questo mese non è ancora configurata. Se ne occupa un admin.</p>}
    </div>
  );
}
