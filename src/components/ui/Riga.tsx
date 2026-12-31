"use client";

import { useRef, useState } from "react";
import { Icona } from "./Icona";
import { Menu, type Punto, type VoceAzione } from "./Menu";

const LARGA = 96;

/** Riga di elenco con i gesti dell'iPad: scorri verso sinistra per le azioni, fino in fondo per la prima; tieni premuto per il menu.
 *  Le stesse azioni sono sempre anche nei tre puntini, per chi usa tastiera o trackpad. */
export function Riga({ id, azioni, menu = azioni, className = "", children }: { id: string; azioni: VoceAzione[]; menu?: VoceAzione[]; className?: string; children: React.ReactNode }) {
  const [x, setX] = useState(0);
  const [segue, setSegue] = useState(false);
  const [punto, setPunto] = useState<Punto | null>(null);
  const g = useRef({ attivo: false, scorre: false, x: 0, y: 0, base: 0, ora: 0, larga: 1, timer: 0, mangia: false });
  const apertura = Math.min(azioni.length, 2) * LARGA;

  const vai = (n: number) => { g.current.ora = n; setX(n); };
  const fine = () => {
    const s = g.current;
    clearTimeout(s.timer);
    // dopo una pressione lunga il dito che si alza non deve aprire la riga
    if (s.mangia) setTimeout(() => { s.mangia = false; }, 60);
    if (!s.attivo) return;
    s.attivo = false;
    setSegue(false);
    if (!s.scorre) return;
    s.mangia = true;
    setTimeout(() => { s.mangia = false; }, 60);
    if (s.ora < -s.larga * 0.55) { vai(0); azioni[0]?.fai(); } else vai(s.ora < -LARGA / 2 ? -apertura : 0);
  };

  return (
    <li data-flip={id} className={`relative overflow-hidden ${className}`}>
      {x < 0 && (
        <div className="absolute inset-y-0 right-0 flex" style={{ width: Math.max(apertura, -x) }}>
          {azioni.slice(0, 2).reverse().map((a, i, tutte) => (
            <button key={a.testo} onClick={() => { vai(0); a.fai(); }} className={`flex min-w-0 flex-col items-center justify-center gap-0.5 px-1 text-sm font-medium text-su ${i === tutte.length - 1 ? "flex-1" : "w-24 shrink-0"} ${a.pericolo ? "bg-errore" : i === tutte.length - 1 ? "bg-azione" : "bg-tenue"}`}>
              {a.icona && <Icona nome={a.icona} className="size-5" />}{a.testo}</button>
          ))}
        </div>
      )}
      <div className={`flex touch-pan-y select-none items-center gap-2 bg-carta px-3 [-webkit-touch-callout:none] ${segue ? "" : "transition-transform duration-200 ease-out"}`} style={x ? { transform: `translateX(${x}px)` } : undefined}
        onPointerDown={(e) => {
          if (e.pointerType === "mouse" || !e.isPrimary) return;
          const s = g.current;
          Object.assign(s, { attivo: true, scorre: false, x: e.clientX, y: e.clientY, base: x, ora: x, larga: e.currentTarget.offsetWidth });
          const dove = { x: e.clientX, y: e.clientY };
          s.timer = window.setTimeout(() => { s.attivo = false; s.mangia = true; vai(0); if (menu.length) setPunto(dove); }, 480);
        }}
        onPointerMove={(e) => {
          const s = g.current;
          if (!s.attivo) return;
          const dx = e.clientX - s.x;
          const dy = e.clientY - s.y;
          if (!s.scorre) {
            if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { clearTimeout(s.timer); s.attivo = false; return; }
            if (Math.abs(dx) < 10 || !azioni.length) return;
            clearTimeout(s.timer);
            s.scorre = true;
            setSegue(true);
            e.currentTarget.setPointerCapture(e.pointerId);
          }
          vai(Math.min(0, Math.max(-s.larga, s.base + dx)));
        }}
        onPointerUp={fine} onPointerCancel={() => { g.current.scorre = false; fine(); vai(0); }}
        onClickCapture={(e) => { if (g.current.mangia || x < 0) { e.preventDefault(); e.stopPropagation(); if (!g.current.mangia) vai(0); } }}
        onContextMenu={(e) => { if (!menu.length) return; e.preventDefault(); clearTimeout(g.current.timer); setPunto({ x: e.clientX, y: e.clientY }); }}>
        {children}
      </div>
      {punto && <Menu voci={menu} punto={punto} chiudi={() => setPunto(null)} />}
    </li>
  );
}
