"use client";

import { useState, useTransition } from "react";

/** Esegue un'azione del server con aggiornamento ottimistico: se fallisce,
 *  a fine transizione React torna da solo ai dati del server e resta l'errore da mostrare. */
export function useAzione() {
  const [inCorso, avvia] = useTransition();
  const [errore, setErrore] = useState<string | null>(null);
  function esegui(azione: () => Promise<string | null>, ottimista?: () => void, riuscita?: () => void) {
    setErrore(null);
    avvia(async () => {
      ottimista?.();
      const e = await azione().catch(() => "Connessione assente. Riprova.");
      if (e) setErrore(e);
      else riuscita?.();
    });
  }
  return { inCorso, errore, setErrore, esegui };
}
