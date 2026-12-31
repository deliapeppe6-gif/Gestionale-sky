"use client";

/** Scelta rapida a pulsanti, al posto di un menu a tendina. */
export function Chip<T extends string>({ titolo, voci, valore, scegli }:
  { titolo: string; voci: { valore: T; testo: string }[]; valore: T; scegli: (v: T) => void }) {
  return (
    <div role="group" aria-label={titolo}>
      <p className="etichetta">{titolo}</p>
      <div className="flex flex-wrap gap-1.5">
        {voci.map((v) => {
          const su = v.valore === valore;
          return (
            <button key={v.valore} type="button" aria-pressed={su} onClick={() => scegli(v.valore)}
              className={`premi min-h-11 min-w-12 rounded-lg border px-4 font-medium ${su ? "border-azione bg-azione text-su" : "border-linea bg-carta"}`}>
              {v.testo}
            </button>
          );
        })}
      </div>
    </div>
  );
}
