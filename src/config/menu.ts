export type Ruolo = "admin" | "staff";
export type NomeIcona = "home" | "dati" | "clienti" | "resi" | "cassa" | "diario" | "gare" | "turni" | "checklist" | "listino" | "impostazioni";
export type VoceMenu = { href: string; titolo: string; breve: string; icona: NomeIcona; gruppo: string; soloAdmin?: boolean; tinta: string };

/** Unico punto in cui si aggiungono o spostano le voci del menu.
 *  `tinta` colora solo l'icona, per riconoscere la sezione senza affaticare. Resi, Vendite e Gare richiamano i vecchi fogli. */
export const MENU: VoceMenu[] = [
  { href: "/", titolo: "Dashboard", breve: "Home", icona: "home", gruppo: "Oggi", tinta: "#5b6b82" },
  { href: "/diario", titolo: "Vendite e ricariche", breve: "Vendite", icona: "diario", gruppo: "Oggi", tinta: "#4a76b8" },
  { href: "/resi", titolo: "Resi / SOST", breve: "Resi", icona: "resi", gruppo: "Oggi", tinta: "#a8842f" },
  { href: "/cassa", titolo: "Chiusure cassa", breve: "Cassa", icona: "cassa", gruppo: "Oggi", tinta: "#3f8078" },
  { href: "/checklist", titolo: "Checklist e scadenze", breve: "Checklist", icona: "checklist", gruppo: "Oggi", tinta: "#a35a6c" },
  { href: "/clienti", titolo: "Clienti", breve: "Clienti", icona: "clienti", gruppo: "Archivio", tinta: "#8a6299" },
  { href: "/listino", titolo: "Listino e codici", breve: "Listino", icona: "listino", gruppo: "Archivio", tinta: "#477f97" },
  { href: "/dati", titolo: "Esplora dati", breve: "Dati", icona: "dati", gruppo: "Archivio", tinta: "#6f68ab" },
  { href: "/gare", titolo: "Report e gare", breve: "Gare", icona: "gare", gruppo: "Gestione", tinta: "#4a8559" },
  { href: "/turni", titolo: "Turni", breve: "Turni", icona: "turni", gruppo: "Gestione", tinta: "#a56b45" },
  { href: "/impostazioni", titolo: "Impostazioni", breve: "Opzioni", icona: "impostazioni", gruppo: "Gestione", tinta: "#66727f" },
];

export const voceAttiva = (percorso: string): VoceMenu =>
  MENU.find((v) => v.href !== "/" && (percorso === v.href || percorso.startsWith(`${v.href}/`))) ?? MENU[0];
