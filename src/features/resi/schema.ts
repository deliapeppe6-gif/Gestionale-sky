import { giornoValido } from "@/lib/date";

const testo = (f: FormData, k: string) => String(f.get(k) ?? "").trim();

export function leggiReso(form: FormData) {
  const data = testo(form, "data");
  const cod_clt = testo(form, "cod_clt");
  const motivo = testo(form, "motivo");
  const lavorazione = testo(form, "lavorazione");
  const cod_fiscale = testo(form, "cod_fiscale").replace(/\s/g, "").toUpperCase();

  if (!giornoValido(data)) return { errore: "Scegli una data valida." } as const;
  if (!/^\d{3,12}$/.test(cod_clt)) return { errore: "Il COD CLT deve contenere solo numeri (da 3 a 12)." } as const;
  if (!motivo || !lavorazione) return { errore: "Scegli motivo e lavorazione." } as const;
  if (cod_fiscale && !/^([A-Z0-9]{16}|\d{11})$/.test(cod_fiscale))
    return { errore: "Il codice fiscale deve avere 16 caratteri (11 cifre per una partita IVA)." } as const;

  return {
    valori: {
      data, cod_clt, motivo, lavorazione,
      cod_fiscale: cod_fiscale || null,
      tech_apparato: testo(form, "tech_apparato") || null,
      motivo_disdetta: testo(form, "motivo_disdetta") || null,
      motivo_sostituzione: testo(form, "motivo_sostituzione") || null,
    },
  } as const;
}
