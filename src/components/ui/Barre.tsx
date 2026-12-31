"use client";

import { useState } from "react";
import { dataLunga } from "@/lib/date";

const euro = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);

/** Grafico a barre per giorno: si tocca una barra per leggerne il valore. */
export function Barre({ titolo, giorni, scelto, scegli, chiaro = false }: {
  titolo: string; giorni: { data: string; tot: number }[]; scelto?: string; scegli?: (data: string) => void; chiaro?: boolean;
}) {
  const [locale, setLocale] = useState(giorni.at(-1)?.data ?? "");
  const attivo = scegli ? scelto : locale;
  const massimo = Math.max(1, ...giorni.map((g) => g.tot));
  const g = giorni.find((x) => x.data === attivo);
  return (
    <figure>
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2" aria-live="polite">
        <span className="font-bold">{titolo}</span>
        <span className="first-letter:uppercase">{g ? <>{dataLunga(g.data)}: <strong>{euro(g.tot)}</strong></> : "Tocca un giorno"}</span>
      </figcaption>
      <div className="flex h-32 gap-1">
        {giorni.map((x, i) => {
          const su = x.data === attivo;
          return (
            <button key={x.data} type="button" aria-pressed={su} aria-label={`${dataLunga(x.data)}, ${euro(x.tot)}`}
              onClick={() => (scegli ? scegli(x.data) : setLocale(x.data))} className="flex min-w-0 flex-1 flex-col justify-end">
              <span className={`barra block min-h-1 rounded-t-md transition-colors ${su ? (chiaro ? "bg-giallo" : "bg-inchiostro") : chiaro ? "bg-white/40" : "bg-azione/55"}`}
                style={{ height: `${(x.tot / massimo) * 84}%`, animationDelay: `${i * 18}ms` }} />
              <span className={`h-5 text-center text-xs ${su ? "font-bold" : ""}`}>{giorni.length < 20 || i % 5 === 0 || su ? Number(x.data.slice(8)) : ""}</span>
            </button>
          );
        })}
      </div>
    </figure>
  );
}
