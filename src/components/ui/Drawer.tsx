"use client";

import { useEffect, useRef } from "react";

/** Pannello laterale su <dialog>: focus, tasto Esc e sfondo sono gestiti dal browser. */
export function Drawer({ titolo, chiudi, children }:
  { titolo: string; chiudi: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog ref={ref} aria-label={titolo} onCancel={(e) => { e.preventDefault(); chiudi(); }}
      className="m-0 ml-auto h-dvh rounded-l-2xl border-l border-linea max-h-dvh w-full max-w-lg bg-fondo p-0 text-inchiostro backdrop:bg-notte/60">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between border-b border-linea bg-carta px-5 py-2">
          <h2 className="titolo text-xl">{titolo}</h2>
          <button type="button" className="premi min-h-11 rounded-lg px-3 font-medium text-azione" onClick={chiudi}>Chiudi</button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      </div>
    </dialog>
  );
}
