export type Ruolo = "admin" | "staff";
export type NomeIcona = "home" | "dati" | "clienti" | "resi" | "cassa" | "diario" | "gare" | "turni" | "checklist" | "listino" | "impostazioni";
export type VoceMenu = {
  href: string; titolo: string; breve?: string; icona: NomeIcona; soloAdmin?: boolean;
  colore: string;  // tinta viva della sezione: fascia del titolo e icona
  sopra: string;   // colore del testo sulla tinta viva
  azione: string;  // versione scura per pulsanti e testi, leggibile sul bianco
};

/** Unico punto in cui si aggiungono o spostano le voci del menu e si cambiano i colori delle sezioni.
 *  Resi resta giallo, Vendite blu e Gare verde come nei vecchi fogli.
 *  Le voci con `breve` compaiono anche nella barra in basso quando lo schermo è stretto. */
export const MENU: VoceMenu[] = [
  { href: "/", titolo: "Dashboard", breve: "Home", icona: "home", colore: "#14213d", sopra: "#ffffff", azione: "#1f4fd8" },
  { href: "/diario", titolo: "Vendite e ricariche", breve: "Vendite", icona: "diario", colore: "#2b5cf0", sopra: "#ffffff", azione: "#1f4fd8" },
  { href: "/resi", titolo: "Resi / SOST", breve: "Resi", icona: "resi", colore: "#ffc21a", sopra: "#14213d", azione: "#14213d" },
  { href: "/cassa", titolo: "Chiusure cassa", breve: "Cassa", icona: "cassa", colore: "#0c8276", sopra: "#ffffff", azione: "#0a6f65" },
  { href: "/clienti", titolo: "Clienti", icona: "clienti", colore: "#b8289c", sopra: "#ffffff", azione: "#a01f87" },
  { href: "/gare", titolo: "Report e gare", icona: "gare", colore: "#15803f", sopra: "#ffffff", azione: "#126c36" },
  { href: "/dati", titolo: "Chiedi ai dati", icona: "dati", colore: "#7440e8", sopra: "#ffffff", azione: "#6531d6" },
  { href: "/checklist", titolo: "Checklist", icona: "checklist", colore: "#cf2f60", sopra: "#ffffff", azione: "#b82553" },
  { href: "/turni", titolo: "Turni", icona: "turni", colore: "#c74a06", sopra: "#ffffff", azione: "#ad3f04" },
  { href: "/listino", titolo: "Listino e codici", icona: "listino", colore: "#0a7699", sopra: "#ffffff", azione: "#086785" },
  { href: "/impostazioni", titolo: "Impostazioni", icona: "impostazioni", colore: "#4b5a7a", sopra: "#ffffff", azione: "#435170", soloAdmin: true },
];

export const voceAttiva = (percorso: string): VoceMenu =>
  MENU.find((v) => v.href !== "/" && (percorso === v.href || percorso.startsWith(`${v.href}/`))) ?? MENU[0];
