"use client";

import { startTransition, useActionState, useEffect, useRef } from "react";
import { salvaReso, type Esito } from "../actions";
import type { Reso } from "../columns";
import type { OpzioniResi } from "../queries";

function Tendina({ nome, titolo, voci, valore, obbligatoria }:
  { nome: string; titolo: string; voci: string[]; valore?: string | null; obbligatoria?: boolean }) {
  // una voce poi disattivata resta selezionabile quando si modifica una riga vecchia
  const tutte = valore && !voci.includes(valore) ? [...voci, valore] : voci;
  return (
    <label className="block">
      <span className="etichetta">{titolo}</span>
      <select className="campo" name={nome} required={obbligatoria} defaultValue={valore ?? ""}>
        <option value="">Scegli</option>
        {tutte.map((v) => <option key={v}>{v}</option>)}
      </select>
    </label>
  );
}

export function ResiForm({ opzioni, oggi, riga, fatto }:
  { opzioni: OpzioniResi; oggi: string; riga: Reso | null; fatto: () => void }) {
  const [esito, invia, inCorso] = useActionState(salvaReso, { n: 0 } as Esito);
  const form = useRef<HTMLFormElement>(null);
  const salvati = useRef(0);

  useEffect(() => {
    if (esito.n === salvati.current) return;
    salvati.current = esito.n;
    form.current?.reset();
    fatto();
  }, [esito.n, fatto]);

  // Invio tramite onSubmit: con action= React svuoterebbe i campi anche in caso di errore.
  return (
    <form ref={form} className="border-t-8 border-giallo bg-carta p-4"
      onSubmit={(e) => {
        e.preventDefault();
        const dati = new FormData(e.currentTarget);
        startTransition(() => invia(dati));
      }}>
      <h2 className="mb-3 text-lg font-bold">{riga ? `Modifica cliente ${riga.cod_clt}` : "Nuova operazione"}</h2>
      <input type="hidden" name="id" value={riga?.id ?? ""} />
      <input type="hidden" name="updated_at" value={riga?.updated_at ?? ""} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="etichetta">Data</span>
          <input className="campo" type="date" name="data" required defaultValue={riga?.data ?? oggi} /></label>
        <label className="block"><span className="etichetta">COD CLT</span>
          <input className="campo" name="cod_clt" inputMode="numeric" autoComplete="off" required defaultValue={riga?.cod_clt} /></label>
        <Tendina nome="motivo" titolo="Motivo" voci={opzioni.motivo} valore={riga?.motivo} obbligatoria />
        <Tendina nome="lavorazione" titolo="Lavorazione" voci={opzioni.lavorazione} valore={riga?.lavorazione} obbligatoria />
        <Tendina nome="tech_apparato" titolo="Tech apparato" voci={opzioni.tech_apparato} valore={riga?.tech_apparato} />
        <label className="block"><span className="etichetta">Codice fiscale</span>
          <input className="campo uppercase" name="cod_fiscale" autoCapitalize="characters" autoComplete="off" autoCorrect="off"
            spellCheck={false} maxLength={16} defaultValue={riga?.cod_fiscale ?? ""} /></label>
        <Tendina nome="motivo_disdetta" titolo="Motivo disdetta" voci={opzioni.motivo_disdetta} valore={riga?.motivo_disdetta} />
        <Tendina nome="motivo_sostituzione" titolo="Motivo sostituzione SOAS" voci={opzioni.motivo_sostituzione} valore={riga?.motivo_sostituzione} />
        <label className="block"><span className="etichetta">Seriale o IMEI</span>
          <input className="campo uppercase" name="seriale" autoComplete="off" autoCapitalize="characters" spellCheck={false} maxLength={60}
            defaultValue={riga?.seriale ?? ""} /></label>
        <label className="block"><span className="etichetta">Scadenza</span>
          <input className="campo" type="date" name="scadenza" defaultValue={riga?.scadenza ?? ""} /></label>
        <label className="block sm:col-span-2"><span className="etichetta">Note interne</span>
          <input className="campo" name="note" maxLength={1000} defaultValue={riga?.note ?? ""} /></label>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button className="bottone" disabled={inCorso}>{inCorso ? "Salvataggio" : riga ? "Salva modifica" : "Salva"}</button>
        {riga && <button type="button" className="bottone-chiaro" onClick={fatto}>Annulla</button>}
        <p role="status" className={esito.errore ? "text-errore" : "text-ok"}>{esito.errore ?? esito.ok}</p>
      </div>
    </form>
  );
}
