"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icona } from "./Icona";

export type VoceAzione = { testo: string; icona?: Parameters<typeof Icona>[0]["nome"]; fai: () => void; pericolo?: boolean };
export type Punto = { x: number; y: number };

/** Azioni rapide nel punto toccato. Frecce, Invio ed Esc funzionano con la tastiera. */
export function Menu({ voci, punto, chiudi }: { voci: VoceAzione[]; punto: Punto; chiudi: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const premuto = useRef(false); // il dito che si alza dopo aver aperto il menu non deve chiuderlo
  const [posto, setPosto] = useState<{ left: number; top: number } | null>(null);
  useLayoutEffect(() => {
    const r = ref.current?.getBoundingClientRect();
    if (r) setPosto({ left: Math.max(8, Math.min(punto.x, innerWidth - r.width - 8)), top: Math.max(8, Math.min(punto.y, innerHeight - r.height - 8)) });
  }, [punto]);
  useEffect(() => { // Esc funziona anche se il menu è stato aperto con il dito e il fuoco è altrove
    const esci = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); chiudi(); } };
    document.addEventListener("keydown", esci, true);
    return () => document.removeEventListener("keydown", esci, true);
  }, [chiudi]);
  useEffect(() => {
    const prima = document.activeElement;
    ref.current?.querySelector("button")?.focus({ preventScroll: true });
    return () => { if (prima instanceof HTMLElement) prima.focus({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className="fixed inset-0 z-60" onPointerDown={() => { premuto.current = true; }} onClick={(e) => { e.stopPropagation(); if (premuto.current) chiudi(); }} onContextMenu={(e) => { e.preventDefault(); if (premuto.current) chiudi(); }}>
      <div ref={ref} role="menu" className="cresce absolute min-w-56 overflow-hidden rounded-xl border border-linea bg-carta py-1 shadow-xl shadow-notte/25" style={posto ?? { visibility: "hidden" }}
        onKeyDown={(e) => {
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          const tutti = [...(ref.current?.querySelectorAll("button") ?? [])];
          tutti[(tutti.findIndex((b) => b === document.activeElement) + (e.key === "ArrowDown" ? 1 : -1) + tutti.length) % tutti.length]?.focus();
        }}>
        {voci.map((v) => (
          <button key={v.testo} role="menuitem" className={`flex min-h-12 w-full items-center justify-between gap-6 px-4 text-left active:bg-fondo hover:bg-fondo ${v.pericolo ? "text-errore" : ""}`}
            onClick={(e) => { e.stopPropagation(); chiudi(); v.fai(); }}>{v.testo}{v.icona && <Icona nome={v.icona} className="size-5" />}</button>
        ))}
      </div>
    </div>, document.body);
}

export function BottoneMenu({ voci, testo = "Altro", solaIcona = false }: { voci: VoceAzione[]; testo?: string; solaIcona?: boolean }) {
  const [punto, setPunto] = useState<Punto | null>(null);
  return (
    <>
      <button type="button" aria-haspopup="menu" aria-expanded={punto !== null} aria-label={solaIcona ? testo : undefined} className={solaIcona ? "premi grid size-11 shrink-0 place-items-center rounded-lg text-tenue" : "bottone-chiaro"}
        onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setPunto({ x: r.right - 224, y: r.bottom + 6 }); }}>
        <Icona nome="puntini" className="size-5" />{!solaIcona && testo}</button>
      {punto && <Menu voci={voci} punto={punto} chiudi={() => setPunto(null)} />}
    </>
  );
}
