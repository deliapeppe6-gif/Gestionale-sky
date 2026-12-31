import type { Reso } from "./columns";

/** Ricerca e filtro operatore, usati sia a schermo sia nell'export.
 *  Il testo cercato non va mai nell'indirizzo (può contenere un codice fiscale). */
export function filtraResi(righe: Reso[], cerca: string, operatore: string) {
  const t = cerca.trim().toLowerCase();
  return righe.filter((r) =>
    (!operatore || r.operatore === operatore) &&
    (!t || [r.cod_clt, r.cod_fiscale, r.motivo, r.lavorazione, r.tech_apparato, r.motivo_disdetta, r.motivo_sostituzione]
      .some((v) => v?.toLowerCase().includes(t))));
}
