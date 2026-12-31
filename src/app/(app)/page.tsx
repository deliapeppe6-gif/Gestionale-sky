import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { dataLunga, oggi } from "@/lib/date";
import { riepilogo } from "@/features/dashboard/queries";
import { VisteFissate } from "@/features/dati/components/VisteFissate";

const euro = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);
const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n);

export default async function Dashboard() {
  const { supabase, utente } = await requireStaff();
  const r = await riepilogo(supabase);
  const punti = Number(r.gara?.punti_totali ?? 0);
  const prossima = r.soglie.find((s) => Number(s.punti_min) > punti);

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold first-letter:uppercase">{dataLunga(oggi())}</h1>

      <dl className="divide-y divide-linea border-y-2 border-inchiostro bg-white">
        {[
          ["Operazioni di oggi", String(r.operazioni)],
          ["Totale cassa", r.totaleCassa === null ? "Chiusura non inserita" : euro(r.totaleCassa)],
          ["Ricariche di oggi", `${r.ricariche}, per ${euro(r.importoRicariche)}`],
        ].map(([k, v]) => (
          <div key={k} className="flex items-baseline justify-between gap-4 px-4 py-4">
            <dt>{k}</dt><dd className="text-xl font-bold">{v}</dd>
          </div>
        ))}
      </dl>

      <Suspense fallback={<div className="h-28 bg-white motion-safe:animate-pulse" />}>
        <VisteFissate db={supabase} utente={utente} />
      </Suspense>

      <section>
        <h2 className="mb-2 text-lg font-bold">Gara del mese</h2>
        {!r.gara ? <p>La gara di questo mese non è ancora configurata.</p> : (
          <>
            <ol className="flex gap-1" aria-label="Soglie">
              {r.soglie.map((s) => {
                const presa = punti >= Number(s.punti_min);
                return (
                  <li key={s.livello} className={`flex-1 py-3 text-center text-sm font-semibold ${presa ? "bg-ok text-white" : "bg-white"}`}>
                    {s.livello}<span className="block text-xs font-normal">{num(Number(s.punti_min))}</span>
                  </li>
                );
              })}
            </ol>
            <p className="mt-2">
              {num(punti)} punti{prossima ? `, ne mancano ${num(Number(prossima.punti_min) - punti)} alla soglia ${prossima.livello}` : ", soglia massima raggiunta"}.
              {" "}Proiezione: {r.gara.proiezione_punti === null ? "non disponibile" : num(Number(r.gara.proiezione_punti))}.
            </p>
          </>
        )}
      </section>
    </div>
  );
}
