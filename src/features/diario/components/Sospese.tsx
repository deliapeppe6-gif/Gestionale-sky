"use client";

import { useEffect } from "react";
import { riprovaSospese, useSospese } from "../sospese";

/** Visibile in ogni pagina finché c'è una vendita non arrivata: non si può perdere cambiando sezione. */
export function Sospese() {
  const n = useSospese().length;
  useEffect(() => {
    if (!n) return;
    const riprova = () => void riprovaSospese();
    const ferma = (e: BeforeUnloadEvent) => e.preventDefault();
    const timer = setInterval(() => navigator.onLine && riprova(), 15_000);
    window.addEventListener("online", riprova);
    window.addEventListener("beforeunload", ferma);
    return () => { clearInterval(timer); window.removeEventListener("online", riprova); window.removeEventListener("beforeunload", ferma); };
  }, [n]);
  return n === 0 ? null : (
    <div role="alert" className="mb-4 flex flex-wrap items-center gap-3 rounded-xl bg-giallo px-4 py-2">
      <p className="flex-1 font-medium">{n === 1 ? "Una vendita non è ancora stata salvata." : `${n} vendite non sono ancora state salvate.`} Non chiudere l&apos;app.</p>
      <button className="bottone-chiaro" onClick={() => void riprovaSospese()}>Riprova ora</button>
    </div>
  );
}
