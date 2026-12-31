import type { Colonna } from "@/lib/export";

export type Reso = {
  id: string; data: string; cod_clt: string; motivo: string; lavorazione: string;
  tech_apparato: string | null; cod_fiscale: string | null; motivo_disdetta: string | null;
  motivo_sostituzione: string | null; created_by: string | null; operatore: string;
};

/** Ordine e nomi come nel vecchio foglio "Giornaliero": valgono per tabella ed export. */
export const COLONNE_RESI: (Colonna<Reso> & { chiave: keyof Reso })[] = (
  [
    ["data", "DATA"], ["cod_clt", "COD CLT"], ["motivo", "MOTIVO"], ["lavorazione", "LAVORAZIONE"],
    ["tech_apparato", "TECH APPARATO SOAS"], ["cod_fiscale", "COD FISCALE"],
    ["motivo_disdetta", "MOTIVO DISDETTA"], ["motivo_sostituzione", "MOTIVO SOSTITUZIONE SOAS"],
    ["operatore", "INSERITO DA"],
  ] as const
).map(([chiave, titolo]) => ({ chiave, titolo, valore: (r: Reso) => r[chiave] }));
