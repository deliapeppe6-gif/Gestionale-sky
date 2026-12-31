"use client";

import { useState } from "react";
import { euro } from "@/features/cassa/model";
import { STATI } from "@/features/resi/stati";
import { dataLunga } from "@/lib/date";
import { useAzione } from "@/lib/useAzione";
import { anonimizzaCliente, salvaCliente, unisciClienti, type Cliente, type Scheda } from "../actions";

const VUOTO: Cliente = { id: "", cod_clt: null, nome: "", cod_fiscale: null, partita_iva: null, telefono: null, email: null, note: null, updated_at: "" };

export function ClienteScheda({ scheda, admin, fatto }: { scheda: Scheda | null; admin: boolean; fatto: () => void }) {
  const [c, setC] = useState(scheda?.cliente ?? VUOTO);
  const { inCorso, errore, esegui } = useAzione();
  const campo = (k: "cod_clt" | "nome" | "cod_fiscale" | "partita_iva" | "telefono" | "email" | "note", titolo: string, extra: object = {}) => (
    <label className="block"><span className="etichetta">{titolo}</span>
      <input className="campo" autoComplete="off" spellCheck={false} value={c[k] ?? ""} onChange={(e) => setC({ ...c, [k]: e.target.value })} {...extra} /></label>
  );
  return (
    <div className="space-y-5">
      {scheda && scheda.doppioni.length > 0 && (
        <section className="space-y-2 rounded-2xl bg-giallo p-3">
          <h3 className="font-bold">Possibili schede doppie</h3>
          {scheda.doppioni.map((d) => (
            <div key={d.id} className="flex flex-wrap items-center gap-3">
              <p className="flex-1">{[d.cod_clt, d.nome, d.cod_fiscale ?? d.partita_iva, d.telefono].filter(Boolean).join(", ")}</p>
              {admin && <button className="bottone-chiaro" disabled={inCorso} onClick={() =>
                confirm("Unire le due schede? Resi e vendite passano a questa scheda, l'altra viene eliminata. Non si può annullare.") &&
                esegui(() => unisciClienti(c.id, d.id), undefined, fatto, "Schede unite")}>Unisci a questa</button>}
            </div>
          ))}
          {!admin && <p className="text-sm">Se sono la stessa persona, chiedi a un admin di unirle.</p>}
        </section>
      )}
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaCliente(c, !scheda), undefined, fatto, "Cliente salvato"); }}>
        <div className="grid grid-cols-2 gap-3">
          {campo("cod_clt", "Codice cliente", { inputMode: "numeric", maxLength: 12 })}
          {campo("nome", "Nome o ragione sociale", { maxLength: 120 })}
          {campo("cod_fiscale", "Codice fiscale", { maxLength: 16, autoCapitalize: "characters" })}
          {campo("partita_iva", "Partita IVA", { inputMode: "numeric", maxLength: 11 })}
          {campo("telefono", "Telefono", { inputMode: "tel", maxLength: 30 })}
          {campo("email", "Email", { type: "email", maxLength: 120 })}
        </div>
        {campo("note", "Note", { maxLength: 1000 })}
        {scheda && scheda.codici.length > 0 && <p className="text-sm">Codici uniti a questa scheda: {scheda.codici.join(", ")}</p>}
        {errore && <p role="alert" className="text-errore">{errore}</p>}
        <button className="bottone w-full" disabled={inCorso}>{inCorso ? "Salvataggio" : "Salva cliente"}</button>
      </form>
      {scheda && (
        <>
          <section><h3 className="mb-2 font-bold">Resi: {scheda.resi.length}</h3>
            <ul className="pannello divide-y divide-linea">
              {scheda.resi.map((r) => <li key={r.id} className="px-3 py-2">{dataLunga(r.data)}, {r.motivo}, {STATI[r.stato]?.testo ?? r.stato}</li>)}
            </ul></section>
          <section><h3 className="mb-2 font-bold">Vendite: {scheda.vendite.length}</h3>
            <ul className="pannello divide-y divide-linea">
              {scheda.vendite.map((v) => <li key={v.id} className="px-3 py-2">{dataLunga(v.data)}, {v.categoria.toLowerCase()}, {euro(v.importo)}{v.esito && `, ${v.esito}`}</li>)}
            </ul>
            <p className="mt-1 text-sm">Le vendite si collegano da sole quando il cellulare è lo stesso della scheda.</p></section>
          {admin && <button className="min-h-11 font-medium text-errore" disabled={inCorso} onClick={() => confirm("Cancellare per sempre i dati personali di questo cliente? Spariscono da scheda, resi, vendite e registro. Restano solo i numeri.") &&
            esegui(() => anonimizzaCliente(c.id), undefined, fatto, "Dati personali cancellati")}>Cancella i dati personali</button>}
        </>
      )}
    </div>
  );
}
