type Soglia = { livello: number; punti_min: number };
const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n);

/** Le soglie della gara come una scala: gradini presi, gradino in salita e, tratteggiato, dove porta la proiezione. */
export function Scala({ soglie, punti, proiezione }: { soglie: Soglia[]; punti: number; proiezione: number | null }) {
  const presi = soglie.filter((s) => s.punti_min <= punti).length;
  const previsti = proiezione === null ? 0 : soglie.filter((s) => s.punti_min <= proiezione).length;
  const da = soglie[presi - 1]?.punti_min ?? 0;
  const a = soglie[presi]?.punti_min;
  const salita = a === undefined ? 0 : Math.max(0, Math.min(1, (punti - da) / (a - da)));
  return (
    <ol className="flex h-44 items-end gap-1.5" aria-label="Soglie della gara">
      {soglie.map((s, i) => {
        const preso = i < presi;
        const previsto = !preso && i < previsti;
        return (
          <li key={s.livello} className="flex h-full min-w-0 flex-1 flex-col justify-end text-center">
            <span className={`mb-1 text-sm ${i === presi - 1 ? "font-bold" : ""}`}>{num(s.punti_min)}</span>
            <span className={`gradino relative block overflow-hidden rounded-t-xl ${preso ? "bg-ok" : previsto ? "border-2 border-b-0 border-dashed border-ok bg-ok/10" : "bg-inchiostro/10"}`}
              style={{ height: `${22 + (i / Math.max(1, soglie.length - 1)) * 58}%`, animationDelay: `${i * 45}ms` }}>
              {i === presi && <span className="absolute inset-x-0 bottom-0 bg-ok/60 transition-[height] duration-500" style={{ height: `${salita * 100}%` }} />}
              <span className={`relative block pt-2 text-lg font-bold ${preso ? "text-white" : ""}`}>{s.livello}</span>
            </span>
            <span className="sr-only">{preso ? "raggiunta" : previsto ? "prevista dalla proiezione" : "da raggiungere"}</span>
          </li>
        );
      })}
    </ol>
  );
}
