import { spostaGiorni } from "@/lib/date";

export type Codice = { codice: string; nome: string; ore: number; lavoro: boolean };
export type Turno = { data: string; profile_id: string; codice: string; note: string | null };
export type Persona = { id: string; nome: string };

/** Giorni dal lunedì della prima settimana alla domenica dell'ultima. */
export function giorniGriglia(inizio: string, fineEsclusa: string) {
  const giornoSettimana = (d: string) => (new Date(d + "T00:00:00Z").getUTCDay() + 6) % 7;
  const giorni: string[] = [];
  const ultimo = spostaGiorni(fineEsclusa, -1);
  const fine = spostaGiorni(ultimo, 6 - giornoSettimana(ultimo));
  for (let d = spostaGiorni(inizio, -giornoSettimana(inizio)); d <= fine; d = spostaGiorni(d, 1)) giorni.push(d);
  return giorni;
}

export const ore = (turni: Turno[], codici: Codice[]) =>
  turni.reduce((s, t) => s + (codici.find((c) => c.codice === t.codice)?.ore ?? 0), 0);

/** Problemi da segnalare all'admin nei giorni indicati. */
export function anomalie(giorni: string[], persone: Persona[], turni: Turno[], codici: Codice[], minimo: number) {
  const lavora = new Set(codici.filter((c) => c.lavoro).map((c) => c.codice));
  const problemi: { data: string; testo: string }[] = [];
  for (const g of giorni) {
    const presenti = turni.filter((t) => t.data === g && lavora.has(t.codice)).length;
    if (presenti < minimo) problemi.push({ data: g, testo: presenti === 0 ? "nessuno in negozio" : `solo ${presenti} in negozio, minimo ${minimo}` });
  }
  for (const p of persone) {
    let fila = 0;
    for (const g of giorni) {
      fila = turni.some((t) => t.profile_id === p.id && t.data === g && lavora.has(t.codice)) ? fila + 1 : 0;
      if (fila === 7) problemi.push({ data: g, testo: `${p.nome} lavora 7 giorni di fila senza riposo` });
    }
  }
  return problemi.sort((a, b) => a.data.localeCompare(b.data));
}
