import "server-only";
import type { Ruolo } from "@/config/menu";
import { FONTI, fonteDi, OP_PER_TIPO, OPERATORI, PERIODI, validaPiano, type NomeFonte, type Piano } from "./catalogo";

const testo = { type: "string" };
const chiuso = (properties: Record<string, unknown>) =>
  ({ type: "object", properties, required: Object.keys(properties), additionalProperties: false });
const oNull = (s: object) => ({ anyOf: [s, { type: "null" }] });

const SCHEMA = chiuso({
  capita: { type: "boolean" },
  piano: chiuso({
    fonte: { type: "string", enum: FONTI },
    filtri: { type: "array", items: chiuso({ col: testo, op: { type: "string", enum: Object.keys(OPERATORI) }, val: testo }) },
    gruppi: { type: "array", items: testo },
    misura: oNull(chiuso({ fn: { type: "string", enum: ["conta", "somma", "media"] }, col: testo })),
    ordina: oNull(chiuso({ col: testo, giu: { type: "boolean" } })),
    limite: { type: "integer" },
  }),
});

function istruzioni(ruolo: Ruolo, oggi: string, contesto: NomeFonte | null) {
  const fonti = FONTI.filter((f) => !fonteDi(f).soloAdmin || ruolo === "admin").map((f) =>
    `${f} (${fonteDi(f).titolo}): ` + Object.entries(fonteDi(f).colonne)
      .map(([k, c]) => `${k}:${c.tipo}${c.valori ? `[${c.valori.join("|")}]` : ""}`).join(", "));
  return `Traduci la domanda di un addetto di negozio in un piano di filtri. Non rispondere alla domanda.
Oggi è ${oggi}. ${contesto ? `L'utente sta guardando: ${contesto}.` : ""}

Fonti e colonne ammesse:
${fonti.join("\n")}

Operatori per tipo: ${Object.entries(OP_PER_TIPO).map(([k, o]) => `${k}: ${o.join(" ")}`).join("; ")}.
Valori di "periodo": ${Object.keys(PERIODI).join(", ")}. "mese" vuole AAAA-MM. "da_oltre_giorni" e "ultimi_giorni" vogliono un numero.
Date AAAA-MM-GG, numeri con il punto. "presente" e "vuoto" hanno val vuoto. Colonna "*" con "contiene" cerca in tutti i testi.
Regole: in chiusure un ammanco ha differenza negativa (ammanco oltre 10 = differenza minore -10).
Una ricarica o vendita valida ha tipo uguale VENDITA ed esito diverso KO. Le ricariche hanno anche categoria uguale RICARICA. Un reso aperto ha in_corso uguale true.
Per classifiche e totali usa gruppi (massimo 2) e misura; con "conta" la col è vuota. Per un elenco misura è null.
I segnaposto come DATO0 vanno ricopiati identici in val.
Se la domanda non si può esprimere così, metti capita=false.`;
}

export const aiAttiva = () => Boolean(process.env.ANTHROPIC_API_KEY);

/** All'AI arrivano solo la domanda e i nomi delle colonne, mai le righe del database.
 *  Codici fiscali, telefoni, email e altri codici scritti nella domanda sono sostituiti da segnaposto. */
export async function interpretaConAI(domanda: string, ruolo: Ruolo, oggi: string, contesto: NomeFonte | null): Promise<Piano | null> {
  const chiave = process.env.ANTHROPIC_API_KEY;
  if (!chiave) return null;

  const dati: string[] = [];
  const mascherata = domanda.replace(/\S+@\S+|\+?\d(?:[ .-]?\d){5,}|\b(?=[a-z0-9]*\d)[a-z0-9]{11,}\b/gi, (x) => `DATO${dati.push(x) - 1}`);

  try {
    const risposta = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": chiave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({
        model: process.env.AI_MODEL || "claude-haiku-5-5",
        max_tokens: 2000,
        system: istruzioni(ruolo, oggi, contesto),
        messages: [{ role: "user", content: mascherata }],
        output_config: { format: { type: "json_schema", schema: SCHEMA } },
      }),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!risposta.ok) {
      console.error("AI non disponibile", risposta.status); // mai la domanda nei log
      return null;
    }
    const corpo = await risposta.json();
    const scritto = corpo.content?.find((b: { type: string }) => b.type === "text")?.text;
    const letto = JSON.parse(scritto);
    if (!letto.capita) return null;
    for (const f of letto.piano.filtri) f.val = String(f.val).replace(/DATO(\d+)/g, (s, i) => dati[Number(i)] ?? s);
    return validaPiano(letto.piano, ruolo);
  } catch {
    return null;
  }
}
