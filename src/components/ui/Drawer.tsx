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
      className="m-0 ml-auto h-dvh rounded-l-3xl max-h-dvh w-full max-w-lg bg-fondo p-0 text-inchiostro backdrop:bg-inchiostro/60">
      <div className="flex h-full flex-col">
        <header className="flex items-center justify-between bg-(--sez,#14213d) px-5 py-3 text-(--sez-sopra,#ffffff)">
          <h2 className="titolo text-xl">{titolo}</h2>
          <button type="button" className="premi min-h-12 rounded-full bg-white/20 px-5 font-semibold" onClick={chiudi}>Chiudi</button>
        </header>
        <div className="flex-1 overflow-y-auto overscroll-contain p-4">{children}</div>
      </div>
    </dialog>
  );
}
