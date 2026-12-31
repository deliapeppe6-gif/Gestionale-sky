import { Icona } from "./Icona";

/** Elenco vuoto: dice perché e offre la mossa successiva. */
export function Vuoto({ icona, titolo, testo, children }: { icona: Parameters<typeof Icona>[0]["nome"]; titolo: string; testo?: string; children?: React.ReactNode }) {
  return (
    <div className="pannello flex flex-col items-center gap-1 px-6 py-10 text-center">
      <span className="mb-2 grid size-14 place-items-center rounded-2xl bg-fondo text-tenue"><Icona nome={icona} className="size-7" /></span>
      <p className="titolo text-lg">{titolo}</p>{testo && <p className="max-w-sm text-tenue">{testo}</p>}
      {children && <div className="mt-3 flex flex-wrap justify-center gap-2">{children}</div>}
    </div>
  );
}
