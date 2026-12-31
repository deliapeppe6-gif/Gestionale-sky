"use client";

import { useRouter } from "next/navigation";
import { useCallback, useDeferredValue, useOptimistic, useState } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { dataLunga } from "@/lib/date";
import { Icona } from "@/components/ui/Icona";
import { useAzione } from "@/lib/useAzione";
import { cambiaStato, eliminaReso } from "../actions";
import type { Reso } from "../columns";
import { filtraResi } from "../filtro";
import type { OpzioniResi } from "../queries";
import { IN_CORSO, rapido, STATI, type Stato } from "../stati";
import { ResiForm } from "./ResiForm";
import { ResoDettaglio } from "./ResoDettaglio";

type Pannello = { tipo: "nuovo" } | { tipo: "dettaglio" | "modifica"; id: string };
const PASSO = 100;

export function ResiView({ righe, opzioni, oggi, mese, giorniFermo, admin }: {
  righe: Reso[]; opzioni: OpzioniResi; oggi: string; mese: string | null; giorniFermo: number; admin: boolean;
}) {
  const router = useRouter();
  const { inCorso, errore, esegui } = useAzione();
  const [viste, ottimista] = useOptimistic(righe, (attuali: Reso[], a: { id: string; stato: Stato | null }) =>
    a.stato === null ? attuali.filter((r) => r.id !== a.id)
      : attuali.map((r) => (r.id === a.id ? { ...r, stato: a.stato as Stato, in_corso: IN_CORSO.includes(a.stato as Stato) } : r)));
  const [filtro, setFiltro] = useState({ cerca: "", operatore: "", stato: "", fermi: false });
  const [pannello, setPannello] = useState<Pannello | null>(null);
  const [quante, setQuante] = useState(PASSO);
  const cerca = useDeferredValue(filtro.cerca);
  const chiudi = useCallback(() => setPannello(null), []);

  const visibili = filtraResi(viste, { ...filtro, cerca }, giorniFermo);
  const operatori = [...new Set(viste.map((r) => r.operatore).filter((o): o is string => Boolean(o)))].sort();
  const fermi = viste.filter((r) => r.in_corso && r.giacenza > giorniFermo).length;
  const scelto = pannello && "id" in pannello ? viste.find((r) => r.id === pannello.id) : undefined;

  const passa = (r: Reso, a: Stato, motivo: string) =>
    esegui(() => cambiaStato(r.id, r.stato, a, motivo), () => ottimista({ id: r.id, stato: a }), undefined, `${r.cod_clt}: ${STATI[a].testo.toLowerCase()}`);
  function elimina(r: Reso) {
    if (!confirm(`Eliminare il reso del cliente ${r.cod_clt}? Resta solo nel registro modifiche.`)) return;
    chiudi();
    esegui(() => eliminaReso(r.id), () => ottimista({ id: r.id, stato: null }));
  }

  return (
    <div className="space-y-4 pb-24">
      <div className="flex flex-wrap items-end gap-3">
        <button className={mese ? "bottone-chiaro" : "bottone"} aria-pressed={!mese} onClick={() => router.push("/resi")}>In corso</button>
        <label><span className="etichetta">Mese</span>
          <input className="campo" type="month" value={mese ?? ""} onChange={(e) => e.target.value && router.push(`/resi?mese=${e.target.value}`)} /></label>
        {fermi > 0 && <button className={filtro.fermi ? "bottone" : "bottone-chiaro"} aria-pressed={filtro.fermi}
          onClick={() => setFiltro({ ...filtro, fermi: !filtro.fermi })}>Fermi da oltre {giorniFermo} giorni: {fermi}</button>}
        <label><span className="etichetta">Stato</span>
          <select className="campo" value={filtro.stato} onChange={(e) => setFiltro({ ...filtro, stato: e.target.value })}>
            <option value="">Tutti</option>
            {Object.entries(STATI).map(([k, s]) => <option key={k} value={k}>{s.testo}</option>)}
          </select></label>
        <label><span className="etichetta">Operatore</span>
          <select className="campo" value={filtro.operatore} onChange={(e) => setFiltro({ ...filtro, operatore: e.target.value })}>
            <option value="">Tutti</option>{operatori.map((o) => <option key={o}>{o}</option>)}
          </select></label>
        <label className="min-w-48 flex-1"><span className="etichetta">Cerca</span>
          <input className="campo" type="search" placeholder="Cliente, codice, seriale" value={filtro.cerca}
            onChange={(e) => setFiltro({ ...filtro, cerca: e.target.value })} /></label>
        <form method="post" action="/resi/export" className="flex gap-2">
          {Object.entries({ mese: mese ?? "", cerca: filtro.cerca, operatore: filtro.operatore, stato: filtro.stato, fermi: filtro.fermi ? "1" : "" })
            .map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <button className="bottone-chiaro" name="formato" value="xlsx">Excel</button>
          <button className="bottone-chiaro" name="formato" value="csv">CSV</button>
        </form>
      </div>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <p role="status" className="text-sm">{visibili.length} {visibili.length === 1 ? "reso" : "resi"}{inCorso ? ", salvataggio in corso" : ""}</p>

      {visibili.length === 0 ? <p className="pannello p-6">Nessun reso con questi filtri.</p> : (
        <ul className="divide-y divide-linea pannello">
          {visibili.slice(0, quante).map((r) => {
            const a = rapido(r.stato);
            return (
              <li key={r.id} className="flex items-center gap-3 px-3">
                <button className="min-h-16 min-w-0 flex-1 py-2 text-left" onClick={() => setPannello({ tipo: "dettaglio", id: r.id })}>
                  <span className="block truncate font-bold">{r.cod_clt}{r.cliente && `, ${r.cliente}`}</span>
                  <span className="block truncate text-sm">{[dataLunga(r.data), r.motivo, r.lavorazione, r.tech_apparato, r.seriale].filter(Boolean).join(", ")}</span>
                </button>
                {r.in_corso && r.giacenza > giorniFermo && <strong className="text-errore">{r.giacenza} g</strong>}
                <span className={`rounded-full px-3 py-1 text-sm font-semibold ${STATI[r.stato].classe}`}>{STATI[r.stato].testo}</span>
                {a && <button className="hidden min-h-12 w-36 rounded-md border border-linea px-2 font-semibold text-azione sm:block"
                  onClick={() => passa(r, a, "")}>{a === "CHIUSO" ? "Chiudi" : "Prendi in carico"}</button>}
              </li>
            );
          })}
        </ul>
      )}
      {quante < visibili.length && <button className="bottone-chiaro w-full" onClick={() => setQuante(quante + PASSO)}>Mostra altri resi</button>}

      <div className="pointer-events-none fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-30 flex justify-end p-4 md:bottom-0 md:p-6 print:hidden">
        <button className="bottone pointer-events-auto min-h-16 rounded-full px-7 text-lg ring-4 ring-white" onClick={() => setPannello({ tipo: "nuovo" })}><Icona nome="resi" />Nuovo reso</button>
      </div>

      {pannello?.tipo === "nuovo" && (
        <Drawer titolo="Nuovo reso" chiudi={chiudi}><ResiForm opzioni={opzioni} oggi={oggi} riga={null} fatto={chiudi} /></Drawer>
      )}
      {scelto && pannello?.tipo === "modifica" && (
        <Drawer titolo={`Modifica ${scelto.cod_clt}`} chiudi={chiudi}><ResiForm opzioni={opzioni} oggi={oggi} riga={scelto} fatto={chiudi} /></Drawer>
      )}
      {scelto && pannello?.tipo === "dettaglio" && (
        <Drawer titolo={`Cliente ${scelto.cod_clt}`} chiudi={chiudi}>
          <ResoDettaglio key={scelto.stato} riga={scelto} admin={admin} cambia={(a, m) => { if (!mese && !IN_CORSO.includes(a)) chiudi(); passa(scelto, a, m); }}
            modifica={() => setPannello({ tipo: "modifica", id: scelto.id })} elimina={() => elimina(scelto)} />
        </Drawer>
      )}
    </div>
  );
}
