"use client";

import { useLayoutEffect, useRef } from "react";
import { fermo } from "@/lib/movimento";

/** Scheda su <dialog>: focus, Esc e sfondo sono gestiti dal browser. Di lato sull'iPad intero, dal basso con lo schermo diviso.
 *  Si chiude anche trascinando l'intestazione; se c'è un modulo iniziato chiede conferma. */
export function Drawer({ titolo, chiudi, children }: { titolo: string; chiudi: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const toccato = useRef(false);
  const presa = useRef<{ x: number; y: number; t: number } | null>(null);
  const inUscita = useRef(false);
  useLayoutEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  const diLato = () => matchMedia("(min-width: 48rem)").matches;
  function esci(da = 0) {
    const d = ref.current;
    if (inUscita.current || !d) return;
    if (toccato.current && !confirm("Chiudere senza salvare?")) { d.style.transform = ""; return; }
    if (fermo()) { chiudi(); return; }
    inUscita.current = true;
    const asse = diLato() ? "X" : "Y";
    const fine = () => { inUscita.current = false; chiudi(); };
    d.animate([{ transform: `translate${asse}(${da}px)` }, { transform: `translate${asse}(100%)` }], { duration: 190, easing: "ease-in", fill: "forwards" }).finished.then(fine, fine);
  }
  const quanto = (e: React.PointerEvent) => (presa.current ? Math.max(0, diLato() ? e.clientX - presa.current.x : e.clientY - presa.current.y) : 0);
  const lascia = (e: React.PointerEvent) => {
    const d = ref.current;
    if (!presa.current || !d) return;
    const q = quanto(e);
    const veloce = q / Math.max(1, e.timeStamp - presa.current.t) > 0.6;
    presa.current = null;
    if (q > 140 || (veloce && q > 40)) esci(q);
    else { d.style.transition = "transform 200ms ease-out"; d.style.transform = ""; }
  };

  return (
    <dialog ref={ref} aria-label={titolo} onCancel={(e) => { e.preventDefault(); esci(); }} onClick={(e) => { if (e.target === ref.current) esci(); }}
      onInput={(e) => { if (e.target instanceof HTMLElement && e.target.closest("form")) toccato.current = true; }} onSubmit={() => { toccato.current = false; }}
      className="mx-0 mb-0 mt-auto h-[92dvh] max-h-dvh w-full max-w-none overflow-hidden rounded-t-2xl border-t border-linea bg-fondo p-0 text-inchiostro backdrop:bg-notte/50 md:m-0 md:ml-auto md:h-dvh md:max-w-lg md:rounded-l-2xl md:rounded-tr-none md:border-l md:border-t-0">
      <div className="flex h-full flex-col">
        <header className="relative flex touch-none select-none items-center justify-between border-b border-linea bg-carta px-5 pb-2 pt-4 md:pt-2"
          onPointerDown={(e) => { if (e.target instanceof Element && e.target.closest("button")) return; presa.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { const d = ref.current; if (presa.current && d) { d.style.transition = "none"; d.style.transform = `translate${diLato() ? "X" : "Y"}(${quanto(e)}px)`; } }}
          onPointerUp={lascia} onPointerCancel={lascia}>
          <span aria-hidden className="absolute left-1/2 top-1.5 h-1.5 w-10 -translate-x-1/2 rounded-full bg-linea md:left-1.5 md:top-1/2 md:h-10 md:w-1.5 md:-translate-y-1/2 md:translate-x-0" />
          <h2 className="titolo text-xl">{titolo}</h2>
          <button type="button" className="premi min-h-11 rounded-lg px-3 font-medium text-azione" onClick={() => esci()}>Chiudi</button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}
