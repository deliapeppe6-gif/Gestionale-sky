import type { NomeIcona } from "@/config/menu";

const FORME: Record<NomeIcona | "altro" | "cerca" | "assistente" | "invia" | "su" | "giu" | "occhio" | "colonne" | "griglia" | "elenco" | "bacheca" | "chiudi" | "puntini" | "copia" | "cancella" | "esci" | "ok" | "freccia", React.ReactNode> = {
  home: <><path d="M4 11.5 12 4.5l8 7" /><path d="M6.5 10v9.5h11V10" /><path d="M10 19.5v-5h4v5" /></>,
  dati: <><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /><path d="M8 11.5v1.5M10.5 8v5M13 10v3" /></>,
  clienti: <><circle cx="9" cy="8.5" r="3.5" /><path d="M2.5 19.5c0-3.6 2.9-5.5 6.5-5.5s6.5 1.9 6.5 5.5" /><path d="M16 5.5a3.2 3.2 0 0 1 0 6M18 14.5c2.2.7 3.5 2.3 3.5 5" /></>,
  resi: <><rect x="3.5" y="10" width="17" height="9.5" rx="2" /><path d="M7 14.8h4M16.5 14.8h.01" /><path d="M8 6.5h7a3 3 0 0 1 3 3" /><path d="m10.5 3.8-2.7 2.7 2.7 2.7" /></>,
  cassa: <><path d="M3.5 13h17v6.5h-17z" /><path d="M6 13V8.5h12V13" /><path d="M9 8.5V4.5h6v4M10.5 16.3h3" /></>,
  diario: <><rect x="6.5" y="3" width="11" height="18" rx="2.5" /><path d="m13 7.5-3 4.5h4l-3 4.5" /></>,
  gare: <><path d="M3.5 20v-4.5H9V11h5.5V6.5h6V20z" /></>,
  turni: <><rect x="3.5" y="5.5" width="17" height="14.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4M8 14h3M13.5 14h2.5M8 17h3" /></>,
  checklist: <><path d="m4 6.5 1.8 1.8L9 5M4 13l1.8 1.8L9 11.5M4 19.5h.01M12.5 7H20M12.5 13.5H20M12.5 19.5H20M6.5 19.5h1" /></>,
  listino: <><path d="M3.5 4.5h8l9 9-7.5 7.5-9.5-9.5z" /><circle cx="8" cy="9" r="1.3" /></>,
  impostazioni: <><path d="M4 7h9M17.5 7H20M4 17h2.5M11 17h9" /><circle cx="15.2" cy="7" r="2.3" /><circle cx="8.8" cy="17" r="2.3" /></>,
  altro: <path d="M4 7h16M4 12h16M4 17h16" />,
  cerca: <><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></>,
  assistente: <><path d="M4 5.5h16v11h-8.5L7 20v-3.5H4z" /><path d="M8 9.5h8M8 12.7h5" /></>,
  invia: <path d="M12 19.5V5M5.5 11.5 12 5l6.5 6.5" />,
  su: <path d="m6 15 6-6 6 6" />,
  giu: <path d="m6 9 6 6 6-6" />,
  occhio: <><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" /><circle cx="12" cy="12" r="2.8" /></>,
  colonne: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M9.2 4.5v15M14.8 4.5v15" /></>,
  griglia: <><rect x="3.5" y="4.5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15" /></>,
  elenco: <path d="M4 6.5h16M4 12h16M4 17.5h16" />,
  bacheca: <><rect x="3.5" y="4.5" width="4.5" height="15" rx="1.2" /><rect x="9.8" y="4.5" width="4.5" height="10" rx="1.2" /><rect x="16" y="4.5" width="4.5" height="12.5" rx="1.2" /></>,
  chiudi: <path d="m6 6 12 12M18 6 6 18" />,
  puntini: <path d="M6 12h.01M12 12h.01M18 12h.01" strokeWidth={3} />,
  copia: <><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5" /><path d="M15.5 8.5V6.5a2.5 2.5 0 0 0-2.5-2.5H6.5A2.5 2.5 0 0 0 4 6.5V13a2.5 2.5 0 0 0 2.5 2.5h2" /></>,
  cancella: <><path d="M8.5 5.5h11v13h-11L3.5 12z" /><path d="m11.5 9.5 5 5M16.5 9.5l-5 5" /></>,
  esci: <path d="M14 4.5H5.5v15H14M10.5 12H20m-3.5-3.5L20 12l-3.5 3.5" />,
  ok: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  freccia: <path d="m9 5 7 7-7 7" />,
};

export function Icona({ nome, className = "size-6" }: { nome: keyof typeof FORME; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className={`shrink-0 ${className}`} fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">
      {FORME[nome]}
    </svg>
  );
}
