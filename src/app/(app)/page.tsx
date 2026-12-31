import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { dataLunga, oggi } from "@/lib/date";
import { riepilogo } from "@/features/dashboard/queries";
import { VisteFissate } from "@/features/dati/components/VisteFissate";

const euro = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);
const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n);

function Delta({ ora, prima, rispetto }: { ora: number; prima: number; rispetto: string }) {
  if (!prima) return <span className="text-sm">Nessun confronto con {rispetto}</span>;
  const d = Math.round(((ora - prima) / prima) * 100);
  return <span className={`text-sm font-semibold ${d >= 0 ? "text-ok" : "text-errore"}`}>{d >= 0 ? "+" : ""}{d}% rispetto a {rispetto}</span>;
}

export default async function Dashboard() {
  const { supabase, utente } = await requireStaff();
  const r = await riepilogo(supabase);
  const punti = Number(r.gara?.punti_totali ?? 0);
  const prossima = r.soglie.find((s) => Number(s.punti_min) > punti);
  const massimo = Math.max(1, ...r.settimana.map((g) => g.tot));

  const avvisi = [
    r.mancaIeri && { testo: "Manca la chiusura cassa di ieri", href: "/cassa" },
    r.differenze > 0 && { testo: `Chiusure con differenze negli ultimi 7 giorni: ${r.differenze}`, href: "/cassa" },
    r.resiFermi > 0 && { testo: `Resi fermi da oltre ${r.fermo} giorni: ${r.resiFermi}`, href: "/resi" },
    r.scadute > 0 && { testo: `Scadenze superate: ${r.scadute}`, href: "/checklist" },
    r.inArrivo > 0 && { testo: `Scadenze in arrivo: ${r.inArrivo}`, href: "/checklist" },
  ].filter((x) => x !== false);

  return (
    <div className="max-w-5xl space-y-6">
      <h1 className="text-2xl font-bold first-letter:uppercase">{dataLunga(oggi())}</h1>

      <nav aria-label="Azioni rapide" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[["/diario", "Nuova vendita"], ["/resi", "Nuovo reso"], ["/cassa", "Chiusura cassa"], ["/checklist", "Checklist"]].map(([href, t]) =>
          <Link key={href} href={href} className="bottone min-h-14">{t}</Link>)}
      </nav>

      {avvisi.length > 0 && (
        <ul className="divide-y divide-inchiostro/20 bg-giallo" aria-label="Da fare">
          {avvisi.map((a) => <li key={a.testo}><Link href={a.href} className="flex min-h-12 items-center justify-between gap-3 px-4 font-semibold"><span>{a.testo}</span><span className="underline">Apri</span></Link></li>)}
        </ul>
      )}

      <dl className="grid grid-cols-2 gap-px bg-linea lg:grid-cols-4">
        <div className="bg-white p-4"><dt>Vendite di oggi</dt><dd><strong className="block text-2xl">{euro(r.vendutoOggi)}</strong>
          <span className="block text-sm">{r.numeroOggi} operazioni</span><Delta ora={r.vendutoOggi} prima={r.vendutoIeri} rispetto="ieri" /></dd></div>
        <div className="bg-white p-4"><dt>Vendite del mese</dt><dd><strong className="block text-2xl">{euro(r.vendutoMese)}</strong>
          <Delta ora={r.vendutoMese} prima={r.vendutoPrima} rispetto="stesso periodo del mese prima" /></dd></div>
        <div className="bg-white p-4"><dt>Cassa di oggi</dt><dd><strong className="block text-2xl">{r.totaleCassa === null ? "Da chiudere" : euro(r.totaleCassa)}</strong></dd></div>
        <div className="bg-white p-4"><dt>Resi in corso</dt><dd><strong className="block text-2xl">{r.resiInCorso}</strong><span className="text-sm">{r.resiOggi} inseriti oggi</span></dd></div>
      </dl>

      <figure className="bg-white p-4"><figcaption className="mb-3 font-bold">Vendite degli ultimi 14 giorni</figcaption>
        <div className="flex h-24 items-end gap-1" role="img" aria-label={r.settimana.map((g) => `${dataLunga(g.data)} ${euro(g.tot)}`).join(", ")}>
          {r.settimana.map((g) => <div key={g.data} className="flex h-full flex-1 flex-col justify-end text-center"><div className="bg-azione" style={{ height: `${(g.tot / massimo) * 80}%` }} />
            <span className="h-4 text-[10px]">{Number(g.data.slice(8))}</span></div>)}
        </div></figure>

      <Suspense fallback={<div className="h-28 bg-white motion-safe:animate-pulse" />}>
        <VisteFissate db={supabase} utente={utente} />
      </Suspense>

      <section>
        <h2 className="mb-2 text-lg font-bold"><Link href="/gare">Gara del mese</Link></h2>
        {!r.gara ? <p>La gara di questo mese non è ancora configurata.</p> : (
          <>
            <ol className="flex gap-1" aria-label="Soglie">
              {r.soglie.map((s) => (
                <li key={s.livello} className={`flex-1 py-3 text-center text-sm font-semibold ${punti >= Number(s.punti_min) ? "bg-ok text-white" : "bg-white"}`}>
                  {s.livello}<span className="block text-xs font-normal">{num(Number(s.punti_min))}</span></li>
              ))}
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
