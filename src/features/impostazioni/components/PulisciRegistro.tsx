"use client";

import { useAzione } from "@/lib/useAzione";
import { pulisciRegistro } from "../actions";

export function PulisciRegistro() {
  const { inCorso, errore, esegui } = useAzione();
  return (
    <div>
      <button className="bottone-chiaro" disabled={inCorso} onClick={() =>
        confirm("Cancellare per sempre le voci del registro più vecchie di un anno?") && esegui(() => pulisciRegistro(365))}>Cancella voci oltre un anno</button>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
    </div>
  );
}
