"use client";

/** Scelta rapida a pulsanti grandi, al posto di un menu a tendina. */
export function Chip<T extends string>({ titolo, voci, valore, scegli }:
  { titolo: string; voci: { valore: T; testo: string }[]; valore: T; scegli: (v: T) => void }) {
  return (
    <div role="group" aria-label={titolo}>
      <p className="etichetta">{titolo}</p>
      <div className="flex flex-wrap gap-2">
        {voci.map((v) => (
          <button key={v.valore} type="button" aria-pressed={v.valore === valore} onClick={() => scegli(v.valore)}
            className={`min-h-12 min-w-14 rounded-md border px-4 font-semibold ${
              v.valore === valore ? "border-azione bg-azione text-white" : "border-linea bg-white"}`}>
            {v.testo}
          </button>
        ))}
      </div>
    </div>
  );
}
