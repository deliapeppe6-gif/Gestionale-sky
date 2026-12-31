/** Data di oggi in Italia, formato AAAA-MM-GG (Vercel gira in UTC). */
export const oggi = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Rome" }).format(new Date());

export const meseCorrente = () => oggi().slice(0, 7);

export const meseValido = (v: unknown): v is string => typeof v === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v);

export const giornoValido = (v: unknown): v is string =>
  typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) &&
  new Date(v + "T00:00:00Z").toISOString().startsWith(v);

export function limitiMese(mese: string) {
  const [a, m] = mese.split("-").map(Number);
  const fine = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10);
  return { inizio: `${mese}-01`, fineEsclusa: fine };
}

export const dataLunga = (iso: string) =>
  new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" })
    .format(new Date(iso + "T00:00:00Z"));
