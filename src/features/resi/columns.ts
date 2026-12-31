import type { Colonna } from "@/lib/export";
import type { Stato } from "./stati";

export type Reso = {
  id: string; data: string; cod_clt: string; motivo: string; lavorazione: string;
  tech_apparato: string | null; cod_fiscale: string | null; motivo_disdetta: string | null;
  motivo_sostituzione: string | null; operatore: string | null; stato: Stato; scadenza: string | null;
  seriale: string | null; note: string | null; in_corso: boolean; giacenza: number;
  cliente_id: string | null; cliente: string | null; telefono: string | null; updated_at: string;
};

/** Ordine e nomi come nel vecchio foglio "Giornaliero", con in coda i campi nuovi. */
export const COLONNE_RESI: Colonna<Reso>[] = (
  [
    ["data", "DATA"], ["cod_clt", "COD CLT"], ["motivo", "MOTIVO"], ["lavorazione", "LAVORAZIONE"],
    ["tech_apparato", "TECH APPARATO SOAS"], ["cod_fiscale", "COD FISCALE"],
    ["motivo_disdetta", "MOTIVO DISDETTA"], ["motivo_sostituzione", "MOTIVO SOSTITUZIONE SOAS"],
    ["operatore", "INSERITO DA"], ["stato", "STATO"], ["giacenza", "GIORNI"], ["scadenza", "SCADENZA"],
    ["seriale", "SERIALE"], ["note", "NOTE"],
  ] as const
).map(([chiave, titolo]) => ({ titolo, valore: (r: Reso) => r[chiave] }));
