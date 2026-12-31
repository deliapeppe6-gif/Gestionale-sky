"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import type { Ruolo } from "@/config/menu";
import { salvaPreferenze } from "./actions";
import type { Preferenze } from "./model";

export type Utente = { id: string; nome: string; ruolo: Ruolo };
type Valore = { pref: Preferenze; cambia: (x: Partial<Preferenze>) => void; utente: Utente; permessi: Record<string, boolean> };
const Contesto = createContext<Valore | null>(null);

/** Preferenze personali: si applicano subito e si salvano in sottofondo, uguali su ogni dispositivo. */
export function Preferenze({ iniziali, utente, permessi, children }: { iniziali: Preferenze; utente: Utente; permessi: Record<string, boolean>; children: React.ReactNode }) {
  const [pref, setPref] = useState(iniziali);
  const ultima = useRef(iniziali);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const cambia = useCallback((x: Partial<Preferenze>) => {
    ultima.current = { ...ultima.current, ...x };
    setPref(ultima.current);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      const e = await salvaPreferenze(ultima.current).catch(() => "Preferenze non salvate: connessione assente.");
      if (e) avvisa(e);
    }, 500);
  }, []);
  return (
    <Contesto.Provider value={{ pref, cambia, utente, permessi }}>
      <div data-tema={pref.tema} data-tinta={pref.tinta} data-testo={pref.testo} data-densita={pref.densita} data-movimento={pref.movimento ? "si" : "no"}>{children}</div>
    </Contesto.Provider>
  );
}

export function usaApp(): Valore {
  const v = useContext(Contesto);
  if (!v) throw new Error("usaApp va usato dentro Preferenze");
  return v;
}
/** I permessi veri sono nel database: qui servono solo a non mostrare pulsanti inutili. */
export function usaPermesso(chiave: string) {
  const { utente, permessi } = usaApp();
  return utente.ruolo === "admin" || permessi[chiave] !== false;
}
