"use client";

import Link from "next/link";
import { useState, type CSSProperties } from "react";
import { Barre } from "@/components/ui/Barre";
import { Icona } from "@/components/ui/Icona";
import { Numero } from "@/components/ui/Numero";
import { Scala } from "@/components/ui/Scala";
import { MENU } from "@/config/menu";
import { SchedaProblema } from "@/features/assistente/components/Schede";
import type { Problema } from "@/features/assistente/tipi";
import { PrimiPassi } from "@/features/preferenze/PrimiPassi";
import { usaApp, usaPermesso } from "@/features/preferenze/Contesto";
import { WIDGET, type NomeWidget } from "@/features/preferenze/model";
import { dataLunga } from "@/lib/date";
import type { riepilogo } from "../queries";

const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n);
const AZIONI: [string, string, string][] = [["/diario", "/diario", "Nuova vendita"], ["/resi", "/resi?nuovo=1", "Nuovo reso"], ["/cassa", "/cassa", "Chiudi la cassa"], ["/checklist", "/checklist", "Checklist"]];
const LARGHI: NomeWidget[] = ["azioni", "viste"];

function Delta({ ora, prima, rispetto }: { ora: number; prima: number; rispetto: string }) {
  if (!prima) return null;
  const d = Math.round(((ora - prima) / prima) * 100);
  return <span className={`text-sm font-medium ${d >= 0 ? "text-ok" : "text-errore"}`}>{d >= 0 ? "+" : ""}{d}% {rispetto}</span>;
}

export function DashboardView({ r, problemi, oggi, ora, children }: {
  r: Awaited<ReturnType<typeof riepilogo>>; problemi: Problema[] | null; oggi: string; ora: number; children?: React.ReactNode;
}) {
  const { pref, cambia, utente } = usaApp();
  const puoChiedere = usaPermesso("assistente");
  const [compone, setCompone] = useState(false);
  const [tutti, setTutti] = useState(false);
  const punti = Number(r.gara?.punti_totali ?? 0);
  const soglie = r.soglie.map((s) => ({ livello: Number(s.livello), punti_min: Number(s.punti_min) }));
  const prossima = soglie.find((s) => s.punti_min > punti);
  const proiezione = r.gara?.proiezione_punti == null ? null : Number(r.gara.proiezione_punti);
  const saluto = ora < 13 ? "Buongiorno" : ora < 18 ? "Buon pomeriggio" : "Buonasera";
  const chiedi = (testo: string) => window.dispatchEvent(new CustomEvent("assistente", { detail: testo }));

  const contenuto: Record<NomeWidget, React.ReactNode> = {
    vendite: (
      <div className="pannello h-full p-5">
        <h2 className="text-tenue">Vendite di oggi</h2>
        <p className="titolo text-4xl"><Numero valore={r.vendutoOggi} tipo="euro" /></p>
        <p className="mb-5 mt-1 flex flex-wrap gap-x-3 text-sm">{r.numeroOggi} operazioni <Delta ora={r.vendutoOggi} prima={r.vendutoIeri} rispetto="su ieri" /></p>
        <Barre titolo="Ultimi 14 giorni" giorni={r.settimana} />
      </div>
    ),
    priorita: (
      <div className="pannello h-full">
        <div className="flex items-center justify-between gap-3 border-b border-linea px-4 py-3"><h2 className="titolo text-lg">Da risolvere</h2>
          {puoChiedere && <button className="min-h-11 font-medium text-azione" onClick={() => chiedi("Da cosa mi conviene partire oggi?")}>Chiedi da dove partire</button>}</div>
        {problemi === null ? <p className="p-4 text-errore">Controllo non riuscito. Ricarica la pagina.</p>
          : problemi.length === 0 ? <p className="flex items-center gap-2 p-4"><Icona nome="ok" className="size-5 text-ok" />Ultimi 14 giorni controllati: è tutto in ordine.</p> : (
            <><ul>{problemi.slice(0, tutti ? undefined : 5).map((p) => <SchedaProblema key={p.id} p={p} chiedi={puoChiedere ? chiedi : undefined} />)}</ul>
              {problemi.length > 5 && <button className="min-h-11 w-full border-t border-linea font-medium text-azione" onClick={() => setTutti(!tutti)}>{tutti ? "Mostra meno" : `Mostra altri ${problemi.length - 5}`}</button>}</>
          )}
      </div>
    ),
    azioni: (
      <nav aria-label="Azioni rapide" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {AZIONI.map(([pagina, href, testo]) => {
          const v = MENU.find((m) => m.href === pagina)!;
          return <Link key={href} href={href} style={{ "--sez": v.tinta } as CSSProperties} className="premi pannello flex min-h-16 items-center gap-3 px-4 font-medium hover:border-azione"><span className="text-(--sez)"><Icona nome={v.icona} /></span>{testo}</Link>;
        })}
      </nav>
    ),
    gara: (
      <div className="pannello h-full p-5">
        <div className="flex items-baseline justify-between gap-2"><h2 className="titolo text-lg">Gara del mese</h2><Link href="/gare" className="inline-flex min-h-11 items-center font-medium text-azione">Apri</Link></div>
        {!r.gara ? <p>La gara di questo mese non è ancora configurata.</p> : (
          <><p className="mb-3"><strong className="titolo text-2xl"><Numero valore={punti} /></strong> punti. {prossima ? <>Ne mancano <strong>{num(prossima.punti_min - punti)}</strong> alla soglia {prossima.livello}.</> : "Soglia massima raggiunta."}</p>
            <Scala soglie={soglie} punti={punti} proiezione={proiezione} />
            {proiezione !== null && <p className="mt-3 text-sm text-tenue">Tratteggio: dove arrivi a fine mese con questo ritmo, {num(proiezione)} punti.</p>}</>
        )}
      </div>
    ),
    mese: (
      <dl className="pannello grid h-full divide-y divide-linea">
        <div className="p-4"><dt className="text-tenue">Vendite del mese</dt><dd className="flex flex-wrap items-baseline gap-x-3"><strong className="titolo text-2xl"><Numero valore={r.vendutoMese} tipo="euro" /></strong><Delta ora={r.vendutoMese} prima={r.vendutoPrima} rispetto="sullo stesso periodo del mese prima" /></dd></div>
        <div className="p-4"><dt className="text-tenue">Cassa di oggi</dt><dd><strong className="titolo text-2xl">{r.totaleCassa === null ? "Da chiudere" : <Numero valore={r.totaleCassa} tipo="euro" />}</strong></dd></div>
        <div className="p-4"><dt className="text-tenue">Resi in corso</dt><dd><strong className="titolo text-2xl"><Numero valore={r.resiInCorso} /></strong> di cui {r.resiOggi} di oggi</dd></div>
      </dl>
    ),
    viste: children,
  };
  const sposta = (i: number, d: number) => {
    const w = [...pref.widget];
    if (i + d < 0 || i + d >= w.length) return;
    [w[i], w[i + d]] = [w[i + d], w[i]];
    cambia({ widget: w });
  };

  return (
    <div className="@container mx-auto max-w-6xl">
      <header className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div><h1 className="titolo text-2xl">{saluto}, {utente.nome}</h1><p className="text-tenue first-letter:uppercase">{dataLunga(oggi)}</p></div>
        <button className={compone ? "bottone" : "bottone-chiaro"} aria-pressed={compone} onClick={() => setCompone(!compone)}>{compone ? "Fatto" : "Personalizza"}</button>
      </header>
      <PrimiPassi />
      <div className="grid gap-4 @3xl:grid-cols-2">
        {pref.widget.map((w, i) => (w.visibile || compone) && (
          <section key={w.id} aria-label={WIDGET[w.id]} className={`min-w-0 ${LARGHI.includes(w.id) ? "@3xl:col-span-2" : ""} ${compone ? "rounded-xl outline-2 outline-dashed outline-azione/50" : ""}`}>
            {compone && (
              <div className="flex items-center gap-1 px-2">
                <span className="flex-1 font-medium">{WIDGET[w.id]}</span>
                <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === 0} aria-label={`Sposta ${WIDGET[w.id]} prima`} onClick={() => sposta(i, -1)}><Icona nome="su" className="size-5" /></button>
                <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === pref.widget.length - 1} aria-label={`Sposta ${WIDGET[w.id]} dopo`} onClick={() => sposta(i, 1)}><Icona nome="giu" className="size-5" /></button>
                <button className="min-h-11 px-2 font-medium text-azione" onClick={() => cambia({ widget: pref.widget.map((x) => (x.id === w.id ? { ...x, visibile: !x.visibile } : x)) })}>{w.visibile ? "Nascondi" : "Mostra"}</button>
              </div>
            )}
            <div className={`${LARGHI.includes(w.id) || compone ? "" : "h-full"} ${w.visibile ? "" : "opacity-40"}`} inert={compone}>{contenuto[w.id]}</div>
          </section>
        ))}
      </div>
    </div>
  );
}
