import type { Reso } from "./columns";

export type FiltroResi = { cerca: string; operatore: string; stato: string; fermi: boolean };

/** Filtri usati sia a schermo sia nell'export.
 *  Il testo cercato non va mai nell'indirizzo (può contenere un codice fiscale). */
export function filtraResi(righe: Reso[], f: FiltroResi, giorniFermo: number) {
  const t = f.cerca.trim().toLowerCase();
  return righe.filter((r) =>
    (!f.operatore || r.operatore === f.operatore) &&
    (!f.stato || r.stato === f.stato) &&
    (!f.fermi || (r.in_corso && r.giacenza > giorniFermo)) &&
    (!t || [r.cod_clt, r.cliente, r.cod_fiscale, r.seriale, r.motivo, r.lavorazione, r.tech_apparato, r.motivo_disdetta, r.motivo_sostituzione, r.note]
      .some((v) => v?.toLowerCase().includes(t))));
}
