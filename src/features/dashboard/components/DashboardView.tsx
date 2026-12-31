"use client";

import Link from "next/link";
import { Barre } from "@/components/ui/Barre";
import { Icona } from "@/components/ui/Icona";
import { Numero } from "@/components/ui/Numero";
import { Scala } from "@/components/ui/Scala";
import { MENU } from "@/config/menu";
import { dataLunga } from "@/lib/date";
import type { riepilogo } from "../queries";

const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n);
const AZIONI: [string, string][] = [["/diario", "Nuova vendita"], ["/resi", "Nuovo reso"], ["/cassa", "Chiudi cassa"], ["/checklist", "Checklist"]];

function Delta({ ora, prima, rispetto }: { ora: number; prima: number; rispetto: string }) {
  if (!prima) return null;
  const d = Math.round(((ora - prima) / prima) * 100);
  return <span className={`inline-block rounded-full px-3 py-1 text-sm font-bold ${d >= 0 ? "bg-ok text-white" : "bg-errore text-white"}`}>{d >= 0 ? "+" : ""}{d}% {rispetto}</span>;
}

export function DashboardView({ r, oggi, nome, ora, children }: {
  r: Awaited<ReturnType<typeof riepilogo>>; oggi: string; nome: string; ora: number; children?: React.ReactNode;
}) {
  const punti = Number(r.gara?.punti_totali ?? 0);
  const soglie = r.soglie.map((s) => ({ livello: Number(s.livello), punti_min: Number(s.punti_min) }));
  const prossima = soglie.find((s) => s.punti_min > punti);
  const proiezione = r.gara?.proiezione_punti == null ? null : Number(r.gara.proiezione_punti);
  const saluto = ora < 13 ? "Buongiorno" : ora < 18 ? "Buon pomeriggio" : "Buonasera";
  const avvisi = [
    r.mancaIeri && { testo: "Manca la chiusura cassa di ieri", href: "/cassa" },
    r.differenze > 0 && { testo: `Chiusure con differenze, ultimi 7 giorni: ${r.differenze}`, href: "/cassa" },
    r.resiFermi > 0 && { testo: `Resi fermi da oltre ${r.fermo} giorni: ${r.resiFermi}`, href: "/resi" },
    r.scadute > 0 && { testo: `Scadenze superate: ${r.scadute}`, href: "/checklist" },
    r.inArrivo > 0 && { testo: `Scadenze in arrivo: ${r.inArrivo}`, href: "/checklist" },
  ].filter((x) => x !== false);

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <section className="grid gap-6 rounded-3xl bg-inchiostro p-5 text-white lg:grid-cols-2">
        <div>
          <p>{saluto}, {nome}. Oggi è {dataLunga(oggi)}.</p>
          <h1 className="mt-4 text-lg">Vendite di oggi</h1>
          <p className="titolo text-6xl"><Numero valore={r.vendutoOggi} tipo="euro" /></p>
          <p className="mt-2 flex flex-wrap items-center gap-3">{r.numeroOggi} operazioni <Delta ora={r.vendutoOggi} prima={r.vendutoIeri} rispetto="su ieri" /></p>
        </div>
        <Barre chiaro titolo="Ultimi 14 giorni" giorni={r.settimana} />
      </section>

      <nav aria-label="Azioni rapide" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {AZIONI.map(([href, testo]) => {
          const v = MENU.find((m) => m.href === href)!;
          return (
            <Link key={href} href={href} className="premi flex min-h-28 flex-col justify-between rounded-3xl p-4 text-lg font-bold" style={{ background: v.colore, color: v.sopra, fontFamily: "var(--font-tondo)" }}>
              <Icona nome={v.icona} className="size-9" />{testo}
            </Link>
          );
        })}
      </nav>

      <div className="grid gap-4 lg:grid-cols-5">
        <section className="pannello p-5 lg:col-span-3">
          <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="titolo text-xl">Gara del mese</h2>
            <Link href="/gare" className="inline-flex min-h-10 items-center font-semibold text-azione">Apri la gara</Link>
          </div>
          {!r.gara ? <p>La gara di questo mese non è ancora configurata.</p> : (
            <>
              <p className="mb-3"><strong className="text-3xl"><Numero valore={punti} /></strong> punti. {prossima
                ? <>Ne mancano <strong>{num(prossima.punti_min - punti)}</strong> al gradino {prossima.livello}.</> : "Sei in cima alla scala."}</p>
              <Scala soglie={soglie} punti={punti} proiezione={proiezione} />
              {proiezione !== null && <p className="mt-3 text-sm">Il tratteggio mostra dove arrivi a fine mese con questo ritmo: {num(proiezione)} punti.</p>}
            </>
          )}
        </section>

        <div className="space-y-4 lg:col-span-2">
          <section aria-label="Da fare">
            {avvisi.length === 0 ? (
              <p className="flex items-center gap-3 rounded-2xl bg-ok p-4 font-bold text-white"><Icona nome="ok" />Tutto in ordine, niente in sospeso.</p>
            ) : (
              <ul className="overflow-hidden rounded-2xl bg-giallo">
                {avvisi.map((a) => <li key={a.testo} className="border-b border-inchiostro/15 last:border-0">
                  <Link href={a.href} className="flex min-h-14 items-center justify-between gap-3 px-4 font-semibold active:bg-inchiostro/10">{a.testo}<Icona nome="freccia" className="size-5" /></Link></li>)}
              </ul>
            )}
          </section>
          <dl className="pannello divide-y divide-linea">
            <div className="p-4"><dt>Vendite del mese</dt><dd className="flex flex-wrap items-center gap-3"><strong className="text-2xl"><Numero valore={r.vendutoMese} tipo="euro" /></strong>
              <Delta ora={r.vendutoMese} prima={r.vendutoPrima} rispetto="sul mese prima" /></dd></div>
            <div className="p-4"><dt>Cassa di oggi</dt><dd><strong className="text-2xl">{r.totaleCassa === null ? "Da chiudere" : <Numero valore={r.totaleCassa} tipo="euro" />}</strong></dd></div>
            <div className="p-4"><dt>Resi in corso</dt><dd><strong className="text-2xl"><Numero valore={r.resiInCorso} /></strong>, di cui {r.resiOggi} di oggi</dd></div>
          </dl>
        </div>
      </div>
      {children}
    </div>
  );
}
