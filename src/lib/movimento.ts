"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";
import { flushSync } from "react-dom";

/** Vero se l'iPad o le Impostazioni chiedono di non muovere niente. */
export const fermo = () => matchMedia("(prefers-reduced-motion: reduce)").matches || document.querySelector('[data-movimento="no"]') !== null;

/** L'elemento toccato si apre e diventa la scheda. Dove il browser non lo sa fare, la scheda si apre e basta. */
export function apriDa(da: Element | null | undefined, aggiorna: () => void) {
  if (!(da instanceof HTMLElement) || typeof document.startViewTransition !== "function" || fermo()) { aggiorna(); return; }
  const radice = document.documentElement;
  da.style.setProperty("view-transition-name", "scheda");
  radice.classList.add("morph");
  const t = document.startViewTransition(() => { da.style.removeProperty("view-transition-name"); flushSync(aggiorna); });
  const fine = () => radice.classList.remove("morph");
  t.finished.then(fine, fine);
}

/** Quando un elenco cambia ordine o colonna, ogni elemento con `data-flip` scivola dal posto vecchio al nuovo. */
export function useScivola(ref: RefObject<HTMLElement | null>) {
  const prima = useRef(new Map<string, { x: number; y: number }>());
  useLayoutEffect(() => {
    const base = ref.current?.getBoundingClientRect();
    if (!base || !ref.current) return;
    const spento = fermo();
    const ora = new Map<string, { x: number; y: number }>();
    const elementi = [...ref.current.querySelectorAll<HTMLElement>("[data-flip]")].slice(0, 150);
    const animazioni: (() => void)[] = [];
    for (const e of elementi) {
      e.getAnimations().forEach((a) => a.id === "scivola" && a.cancel());
      const r = e.getBoundingClientRect();
      const chiave = e.dataset.flip ?? "";
      const qui = { x: r.left - base.left, y: r.top - base.top };
      ora.set(chiave, qui);
      const la = prima.current.get(chiave);
      const dx = la ? la.x - qui.x : 0;
      const dy = la ? la.y - qui.y : 0;
      if (!spento && la && (Math.abs(dx) > 1 || Math.abs(dy) > 1) && Math.abs(dy) < 900)
        animazioni.push(() => { e.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "none" }], { duration: 280, easing: "cubic-bezier(.2,.8,.2,1)", id: "scivola" }); });
    }
    animazioni.forEach((f) => f());
    prima.current = ora;
  });
}
