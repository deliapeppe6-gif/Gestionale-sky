"use client";

import { Fragment, useCallback, useState } from "react";
import { dataLunga } from "@/lib/date";
import { eliminaReso } from "../actions";
import { COLONNE_RESI, type Reso } from "../columns";
import { filtraResi } from "../filtro";
import type { OpzioniResi } from "../queries";
import { ResiForm } from "./ResiForm";

const colonne = COLONNE_RESI.filter((c) => c.chiave !== "data");

export function ResiView({ righe, opzioni, oggi, mese, giorno, admin }:
  { righe: Reso[]; opzioni: OpzioniResi; oggi: string; mese: string; giorno: string; admin: boolean }) {
  const [cerca, setCerca] = useState("");
  const [operatore, setOperatore] = useState("");
  const [inModifica, setInModifica] = useState<Reso | null>(null);
  const [errore, setErrore] = useState<string | null>(null);
  const fatto = useCallback(() => setInModifica(null), []);

  const visibili = filtraResi(righe, cerca, operatore);
  const operatori = [...new Set(righe.map((r) => r.operatore).filter(Boolean))].sort();
  const giorni = [...new Set(visibili.map((r) => r.data))];

  async function elimina(r: Reso) {
    if (!confirm(`Eliminare la riga del cliente ${r.cod_clt}? Non si può annullare.`)) return;
    setErrore(await eliminaReso(r.id));
  }

  return (
    <div className="space-y-4">
      <ResiForm key={inModifica?.id ?? "nuovo"} opzioni={opzioni} oggi={oggi} riga={inModifica} fatto={fatto} />

      <div className="flex flex-wrap items-end gap-3">
        {/* mese e giorno ricaricano la pagina: non sono dati personali */}
        <form method="get" className="flex flex-wrap items-end gap-3">
          <label><span className="etichetta">Mese</span><input className="campo" type="month" name="mese" defaultValue={mese} /></label>
          <label><span className="etichetta">Solo il giorno</span><input className="campo" type="date" name="giorno" defaultValue={giorno} /></label>
          <button className="bottone-chiaro">Mostra</button>
          {giorno && <a className="bottone-chiaro" href={`/resi?mese=${mese}`}>Tutto il mese</a>}
        </form>
        <label><span className="etichetta">Operatore</span>
          <select className="campo" value={operatore} onChange={(e) => setOperatore(e.target.value)}>
            <option value="">Tutti</option>
            {operatori.map((o) => <option key={o}>{o}</option>)}
          </select></label>
        <label className="min-w-48 flex-1"><span className="etichetta">Cerca</span>
          <input className="campo" type="search" placeholder="Codice cliente, codice fiscale, motivo"
            value={cerca} onChange={(e) => setCerca(e.target.value)} /></label>
        <form method="post" action="/resi/export" className="flex gap-2">
          {Object.entries({ mese, giorno, cerca, operatore }).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
          <button className="bottone-chiaro" name="formato" value="xlsx">Esporta Excel</button>
          <button className="bottone-chiaro" name="formato" value="csv">Esporta CSV</button>
        </form>
      </div>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <p className="text-sm">{visibili.length} {visibili.length === 1 ? "operazione" : "operazioni"}</p>

      {visibili.length === 0 ? (
        <p className="bg-white p-6">Nessuna operazione con questi filtri. Cambia mese o inseriscine una dal modulo.</p>
      ) : (
        <div className="max-h-[70dvh] overflow-auto border border-linea bg-white">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead className="sticky top-0 bg-giallo">
              <tr>{colonne.map((c) => <th key={c.chiave} className="px-3 py-3">{c.titolo}</th>)}<th className="px-3">Azioni</th></tr>
            </thead>
            <tbody>
              {giorni.map((g) => (
                <Fragment key={g}>
                  <tr className="bg-inchiostro text-white">
                    <th colSpan={colonne.length + 1} className="px-3 py-2">{dataLunga(g)}</th>
                  </tr>
                  {visibili.filter((r) => r.data === g).map((r) => (
                    <tr key={r.id} className="border-b border-linea even:bg-fondo">
                      {colonne.map((c) => <td key={c.chiave} className="px-3 py-1">{r[c.chiave]}</td>)}
                      <td className="px-2 py-1">
                        <button className="min-h-12 px-3 font-semibold text-azione"
                          onClick={() => { setInModifica(r); window.scrollTo({ top: 0 }); }}>Modifica</button>
                        {admin && <button className="min-h-12 px-3 font-semibold text-errore" onClick={() => elimina(r)}>Elimina</button>}
                      </td>
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
