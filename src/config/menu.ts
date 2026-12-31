export type Ruolo = "admin" | "staff";

/** Unico punto in cui si aggiungono o spostano le voci del menu.
 *  `colore` richiama l'intestazione del vecchio foglio della sezione. */
export const MENU: { href: string; titolo: string; colore: string; soloAdmin?: boolean }[] = [
  { href: "/", titolo: "Dashboard", colore: "#94a3b8" },
  { href: "/dati", titolo: "Chiedi ai dati", colore: "#c084fc" },
  { href: "/clienti", titolo: "Clienti", colore: "#f0abfc" },
  { href: "/resi", titolo: "Resi / SOST", colore: "#ffd43b" },
  { href: "/cassa", titolo: "Chiusure cassa", colore: "#e2e8f0" },
  { href: "/diario", titolo: "Vendite e ricariche", colore: "#5b8def" },
  { href: "/gare", titolo: "Report e gare", colore: "#4caf7a" },
  { href: "/turni", titolo: "Turni", colore: "#fb923c" },
  { href: "/checklist", titolo: "Checklist e scadenze", colore: "#f87171" },
  { href: "/listino", titolo: "Listino e codici", colore: "#22d3ee" },
  { href: "/impostazioni", titolo: "Impostazioni", colore: "#94a3b8", soloAdmin: true },
];
