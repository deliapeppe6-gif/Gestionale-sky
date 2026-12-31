import { Icona } from "./Icona";

/** Avanzamento a cerchio: quando è completo diventa una spunta. */
export function Anello({ fatto, su }: { fatto: number; su: number }) {
  const quota = su ? fatto / su : 0;
  const completo = su > 0 && fatto === su;
  return (
    <span className="relative grid size-14 shrink-0 place-items-center">
      <svg viewBox="0 0 40 40" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="20" cy="20" r="17" fill={completo ? "var(--color-ok)" : "none"} stroke="var(--color-linea)" strokeWidth="5" />
        <circle cx="20" cy="20" r="17" fill="none" stroke={completo ? "var(--color-ok)" : "var(--color-azione)"} strokeWidth="5" strokeLinecap="round" pathLength={100}
          strokeDasharray="100" strokeDashoffset={100 - quota * 100} className="transition-[stroke-dashoffset] duration-500" opacity={quota ? 1 : 0} />
      </svg>
      {completo ? <span className="spunta relative text-white"><Icona nome="ok" /></span> : <strong className="relative">{fatto}/{su}</strong>}
      {completo && <span className="sr-only">completa</span>}
    </span>
  );
}
