"use client";

import { useEffect, useRef, useState } from "react";

const FORMATI = {
  euro: new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }),
  numero: new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 }),
};

/** Numero che scorre dal valore vecchio al nuovo quando cambia, per far vedere cosa si è mosso. */
export function Numero({ valore, tipo = "numero" }: { valore: number; tipo?: keyof typeof FORMATI }) {
  const [visto, setVisto] = useState(valore);
  const da = useRef(valore);
  useEffect(() => {
    const partenza = da.current;
    if (partenza === valore) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { da.current = valore; setVisto(valore); return; }
    let quadro = 0;
    let inizio: number | null = null;
    const passo = (t: number) => {
      inizio ??= t;
      const x = Math.min(1, (t - inizio) / 450);
      const ora = x === 1 ? valore : partenza + (valore - partenza) * (1 - (1 - x) ** 3);
      da.current = ora;
      setVisto(ora);
      if (x < 1) quadro = requestAnimationFrame(passo);
    };
    quadro = requestAnimationFrame(passo);
    return () => cancelAnimationFrame(quadro);
  }, [valore]);
  // gli interi restano interi anche mentre scorrono
  return <>{FORMATI[tipo].format(tipo === "numero" && Number.isInteger(valore) ? Math.round(visto) : visto)}</>;
}
