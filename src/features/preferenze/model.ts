import { MENU } from "@/config/menu";

export const WIDGET = { vendite: "Vendite di oggi", priorita: "Da risolvere", azioni: "Azioni rapide", gara: "Gara del mese", mese: "Numeri del mese", viste: "Viste salvate" } as const;
export type NomeWidget = keyof typeof WIDGET;
export const TINTE = { blu: "Blu", verde: "Verde", prugna: "Prugna", terra: "Terra", grafite: "Grafite" } as const;
export type VistaElenco = "elenco" | "griglia" | "bacheca";

export type Preferenze = {
  tema: "auto" | "chiaro" | "scuro"; tinta: keyof typeof TINTE; testo: "normale" | "grande"; densita: "comoda" | "compatta"; movimento: boolean;
  iniziale: string; barra: string[]; widget: { id: NomeWidget; visibile: boolean }[];
  operatore: string; pagamento: "CONTANTI" | "POS"; vistaResi: VistaElenco; vistaVendite: VistaElenco; guida: string[];
};

export const BASE: Preferenze = {
  tema: "auto", tinta: "blu", testo: "normale", densita: "comoda", movimento: true, iniziale: "/", barra: ["/", "/diario", "/resi", "/cassa"],
  widget: (Object.keys(WIDGET) as NomeWidget[]).map((id) => ({ id, visibile: true })),
  operatore: "", pagamento: "CONTANTI", vistaResi: "elenco", vistaVendite: "elenco", guida: [],
};

/** Primi passi per chi entra la prima volta. "chiusa" li nasconde. */
export const PASSI = ["vendita", "cerca", "assistente", "aspetto"] as const;

const uno = <T extends string>(v: unknown, ammessi: readonly T[], base: T): T => (ammessi.includes(v as T) ? (v as T) : base);

/** Completa e ripulisce quanto salvato: una preferenza vecchia o sbagliata torna al valore di partenza. */
export function leggiPreferenze(x: unknown): Preferenze {
  const p = (typeof x === "object" && x !== null ? x : {}) as Record<string, unknown>;
  const pagine = MENU.map((v) => v.href);
  const barra = Array.isArray(p.barra) ? [...new Set(p.barra.filter((h): h is string => pagine.includes(h as string)))].slice(0, 4) : [];
  const salvati = (Array.isArray(p.widget) ? p.widget : []) as { id?: unknown; visibile?: unknown }[];
  const noti = salvati.filter((w) => typeof w?.id === "string" && w.id in WIDGET).map((w) => ({ id: w.id as NomeWidget, visibile: w.visibile !== false }));
  return {
    tema: uno(p.tema, ["auto", "chiaro", "scuro"], BASE.tema), tinta: uno(p.tinta, Object.keys(TINTE) as (keyof typeof TINTE)[], BASE.tinta),
    testo: uno(p.testo, ["normale", "grande"], BASE.testo), densita: uno(p.densita, ["comoda", "compatta"], BASE.densita), movimento: p.movimento !== false,
    iniziale: uno(p.iniziale, pagine, "/"), barra: barra.length === 4 ? barra : BASE.barra,
    widget: [...noti, ...BASE.widget.filter((w) => !noti.some((n) => n.id === w.id))],
    operatore: typeof p.operatore === "string" ? p.operatore.slice(0, 60) : "", pagamento: uno(p.pagamento, ["CONTANTI", "POS"], "CONTANTI"),
    vistaResi: uno(p.vistaResi, ["elenco", "griglia", "bacheca"], "elenco"), vistaVendite: uno(p.vistaVendite, ["elenco", "griglia"], "elenco"),
    guida: Array.isArray(p.guida) ? [...PASSI, "chiusa"].filter((x) => (p.guida as unknown[]).includes(x)) : [],
  };
}
