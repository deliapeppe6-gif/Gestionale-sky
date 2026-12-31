import "server-only";
import type { Ruolo } from "@/config/menu";
import { FONTI, fonteDi, OP_PER_TIPO, OPERATORI, PERIODI, validaPiano, type NomeFonte, type Piano } from "@/features/dati/catalogo";
import { esegui } from "@/features/dati/esegui";
import { conTesto, interpretaConRegole } from "@/features/dati/regole";
import { calcola } from "@/features/gare/model";
import { garaDelMese } from "@/features/gare/queries";
import { eStato, STATI } from "@/features/resi/stati";
import { giornoValido, meseValido, oggi } from "@/lib/date";
import type { createClient } from "@/lib/supabase/server";
import { diagnosi } from "./diagnosi";
import { Maschera } from "./maschera";
import type { Azione, ConfigAssistente, Evento, Proposta } from "./tipi";

type Client = Awaited<ReturnType<typeof createClient>>;
type Contesto = { db: Client; ruolo: Ruolo; config: ConfigAssistente; pagina: string; manda: (e: Evento) => void };
type Blocco = { type: string; text?: string; id?: string; name?: string; input?: unknown };

const FONTE_PAGINA: Record<string, NomeFonte> = { "/resi": "resi", "/cassa": "chiusure", "/diario": "diario", "/clienti": "clienti" };
const testo = { type: "string" };
const oggetto = (properties: Record<string, unknown>, required = Object.keys(properties)) => ({ type: "object", properties, required, additionalProperties: false });
const PIANO = oggetto({
  fonte: { type: "string", enum: FONTI },
  filtri: { type: "array", items: oggetto({ col: testo, op: { type: "string", enum: Object.keys(OPERATORI) }, val: testo }) },
  gruppi: { type: "array", items: testo, description: "Massimo 2 colonne" },
  misura: { anyOf: [oggetto({ fn: { type: "string", enum: ["conta", "somma", "media"] }, col: testo }), { type: "null" }] },
  ordina: { anyOf: [oggetto({ col: testo, giu: { type: "boolean" } }), { type: "null" }] },
  limite: { type: "integer" }, colonne: { type: "array", items: testo, description: "Vuoto per tutte" },
});

const STRUMENTI = [
  { name: "interroga", description: "Legge i dati del negozio. Con misura e gruppi calcola totali e classifiche. Usalo ogni volta che serve un numero: non stimare mai.", input_schema: PIANO },
  { name: "controllo_negozio", description: "Controllo completo: chiusure mancanti, differenze di cassa con cause probabili, vendite doppie, credito, resi fermi, scadenze, turni, gara. Usalo per domande come cosa non va, cosa devo fare, perché non quadra.", input_schema: oggetto({}) },
  { name: "resi_in_corso", description: "Resi ancora in corso con il loro id, dal più vecchio. Usalo prima di proporre un cambio di stato: gli id servono a stato_resi.", input_schema: oggetto({}) },
  { name: "gara", description: "Situazione della gara di un mese: punti, soglie, proiezione, punti per operatore, voci con il loro punteggio.", input_schema: oggetto({ mese: { type: "string", description: "AAAA-MM" } }) },
  { name: "turni", description: "Turni assegnati fra due date, con gli id delle persone e i codici disponibili.", input_schema: oggetto({ da: testo, a: testo }) },
  { name: "mostra_tabella", description: "Fa vedere all'utente una tabella con i dati veri, esportabile. Usalo quando l'elenco è utile da consultare, invece di scriverlo nel testo.", input_schema: oggetto({ titolo: testo, piano: PIANO }) },
  { name: "proponi", description: "Propone azioni che l'utente conferma con un tocco. Non eseguono niente da sole. Usalo quando un problema si può risolvere da qui.", input_schema: oggetto({
    proposte: { type: "array", items: oggetto({
      titolo: { type: "string", description: "Verbo e oggetto, per esempio Prendi in carico 3 resi" }, dettaglio: { type: "array", items: testo },
      azione: { anyOf: [
        oggetto({ tipo: { type: "string", enum: ["stato_resi"] }, ids: { type: "array", items: testo }, stato: { type: "string", enum: Object.keys(STATI) }, motivo: { type: "string", description: "Obbligatorio per ANNULLATO e per riaprire, altrimenti vuoto" } }),
        oggetto({ tipo: { type: "string", enum: ["crea_scadenza"] }, titolo: testo, scadenza: { type: "string", description: "AAAA-MM-GG" }, categoria: { type: "string", enum: ["FATTURA", "CONSEGNA", "CONFERMA", "FISCALE", "FORNITORE", "COMMERCIALE", "ALTRO"] }, priorita: { type: "string", enum: ["ALTA", "NORMALE", "BASSA"] }, note: testo }),
        oggetto({ tipo: { type: "string", enum: ["registra_vendita"] }, importo: { type: "number" }, metodo: { type: "string", enum: ["CONTANTI", "POS"] }, operatore: testo, data: testo, cliente: testo, cellulare: testo }),
        oggetto({ tipo: { type: "string", enum: ["turni"] }, voci: { type: "array", items: oggetto({ data: testo, profile_id: testo, codice: testo }) } }),
        oggetto({ tipo: { type: "string", enum: ["salva_vista"] }, nome: testo, piano: PIANO }),
      ] } }) } }) },
];
const PASSI: Record<string, string> = { interroga: "Leggo i dati", controllo_negozio: "Controllo tutto il negozio", resi_in_corso: "Guardo i resi", gara: "Guardo la gara", turni: "Guardo i turni", mostra_tabella: "Preparo la tabella", proponi: "Preparo le azioni" };

function istruzioni(c: Contesto, negozio: string) {
  const fonti = FONTI.filter((f) => !fonteDi(f).soloAdmin || c.ruolo === "admin").map((f) => `${f} (${fonteDi(f).titolo}): ` +
    Object.entries(fonteDi(f).colonne).map(([k, x]) => `${k}:${x.tipo}${x.valori ? `[${x.valori.join("|")}]` : ""}`).join(", "));
  return `Sei l'assistente di gestione di un negozio di telefonia e TV${negozio ? ` (${negozio})` : ""}. Parli con chi lavora al banco o lo dirige: il tuo compito è risolvere problemi, non descriverli.
Oggi è ${oggi()}. L'utente è ${c.ruolo === "admin" ? "admin" : "staff: non può cambiare turni né impostazioni"} e sta guardando la pagina ${c.pagina}.

Come lavori:
- Prima leggi i dati con gli strumenti, poi rispondi. Ogni numero che scrivi viene da uno strumento.
- Se la causa di un problema non è chiara, incrocia più letture (per esempio chiusure e vendite dello stesso giorno) prima di dare un parere, e distingui ciò che è certo da ciò che è probabile.
- Chiudi con la mossa più utile. Se si può fare da qui, usa proponi: l'utente conferma, tu non esegui niente. Non dire mai che un'azione è già stata fatta.
- Se un'informazione manca nei dati, dillo in una frase.

Dati personali: nomi, codici, telefoni e operatori ti arrivano come segnaposto, per esempio [CLIENTE_3] o [PERSONA_1]. Ricopiali identici, parentesi comprese: l'utente vedrà il valore vero. Non provare a indovinarli.

Regole del negozio:
- Vendita o ricarica valida: tipo uguale VENDITA ed esito diverso KO. Le ricariche hanno categoria RICARICA. CARICO è credito acquistato, non un incasso.
- Reso aperto: in_corso uguale true. Ammanco: differenza negativa. Findo e rate restano fuori dal totale di cassa.
- Una riga con tag può essere esclusa dalla cassa o dal saldo.
${c.config.istruzioni ? `\nIndicazioni del titolare:\n${c.config.istruzioni}\n` : ""}
Fonti e colonne:
${fonti.join("\n")}
Operatori per tipo: ${Object.entries(OP_PER_TIPO).map(([k, o]) => `${k}: ${o.join(" ")}`).join("; ")}.
"periodo" vuole ${Object.keys(PERIODI).join(", ")}. "mese" vuole AAAA-MM. "da_oltre_giorni" e "ultimi_giorni" vogliono un numero. "presente" e "vuoto" hanno val vuoto. Date AAAA-MM-GG, numeri con il punto. Colonna "*" con "contiene" cerca in tutti i testi. Con "conta" la col è vuota.

Stile: italiano semplice, risposta breve e diretta, prima la conclusione. Al massimo un elenco corto. Niente tabelle nel testo, niente titoli, niente premesse.`;
}

/** Trasforma una proposta dell'AI in un'azione sicura, oppure la scarta. */
function controllaProposta(x: unknown, ruolo: Ruolo): Proposta | null {
  const p = x as { titolo?: unknown; dettaglio?: unknown; azione?: Record<string, unknown> } | null;
  if (!p || typeof p.titolo !== "string" || !p.azione) return null;
  const a = p.azione;
  const s = (v: unknown, n = 200) => (typeof v === "string" ? v.trim().slice(0, n) : "");
  let azione: Azione | null = null;
  if (a.tipo === "stato_resi" && Array.isArray(a.ids) && a.ids.length && eStato(a.stato)) azione = { tipo: "stato_resi", ids: a.ids.map(String).slice(0, 50), stato: a.stato, motivo: s(a.motivo, 300) };
  if (a.tipo === "crea_scadenza" && s(a.titolo)) azione = { tipo: "crea_scadenza", titolo: s(a.titolo, 160), scadenza: giornoValido(a.scadenza) ? a.scadenza : null, categoria: s(a.categoria) || "ALTRO",
    priorita: a.priorita === "ALTA" || a.priorita === "BASSA" ? a.priorita : "NORMALE", note: s(a.note, 1000) };
  if (a.tipo === "registra_vendita" && typeof a.importo === "number" && a.importo > 0) azione = { tipo: "registra_vendita", importo: a.importo, metodo: a.metodo === "POS" ? "POS" : "CONTANTI", operatore: s(a.operatore, 60),
    data: giornoValido(a.data) ? a.data : oggi(), cliente: s(a.cliente, 100), cellulare: s(a.cellulare, 30) };
  if (a.tipo === "turni" && ruolo === "admin" && Array.isArray(a.voci)) {
    const voci = (a.voci as Record<string, unknown>[]).filter((v) => giornoValido(v.data)).map((v) => ({ data: String(v.data), profile_id: s(v.profile_id), codice: s(v.codice, 3) })).slice(0, 100);
    if (voci.length) azione = { tipo: "turni", voci };
  }
  if (a.tipo === "salva_vista") { const piano = validaPiano(a.piano, ruolo); if (piano && s(a.nome)) azione = { tipo: "salva_vista", nome: s(a.nome, 60), piano }; }
  if (!azione) return null;
  // il riassunto che si conferma nasce dai dati dell'azione, non solo dalle parole dell'AI
  const certo = azione.tipo === "stato_resi" ? [`${azione.ids.length === 1 ? "Un reso passa" : `${azione.ids.length} resi passano`} a: ${STATI[azione.stato].testo}`] : azione.tipo === "registra_vendita" ? [`${azione.importo} €, ${azione.metodo.toLowerCase()}, ${azione.operatore || "operatore da indicare"}, ${azione.data}`]
    : azione.tipo === "crea_scadenza" ? [`${azione.titolo}${azione.scadenza ? `, ${azione.scadenza}` : ""}`] : azione.tipo === "turni" ? [`${azione.voci.length} turni`] : azione.tipo === "salva_vista" ? [azione.nome] : [];
  const extra = Array.isArray(p.dettaglio) ? p.dettaglio.filter((d): d is string => typeof d === "string").slice(0, 8) : [];
  return { titolo: p.titolo.slice(0, 80), dettaglio: [...certo, ...extra.filter((d) => !certo.includes(d))], azione };
}

async function usaStrumento(nome: string, input: unknown, c: Contesto, m: Maschera): Promise<string> {
  const vero = m.svelaTutto(input) as Record<string, unknown>;
  if (nome === "interroga" || nome === "mostra_tabella") {
    const piano = validaPiano(nome === "interroga" ? vero : vero.piano, c.ruolo);
    if (!piano) throw new Error("Piano non valido: controlla nomi di colonna, operatori e valori ammessi.");
    const r = await esegui(c.db, nome === "interroga" ? { ...piano, limite: Math.min(piano.limite, 60) } : piano);
    if (nome === "mostra_tabella") {
      c.manda({ t: "tabella", titolo: m.svela(String(vero.titolo ?? "Risultato")), piano, risultato: r });
      return `Tabella mostrata: ${r.totale} righe.`;
    }
    return JSON.stringify({ totale: r.totale, mostrate: r.righe.length, parziale: r.parziale, righe: r.righe.map((x) => m.riga(x)) });
  }
  if (nome === "controllo_negozio") {
    const problemi = await diagnosi(c.db);
    c.manda({ t: "problemi", problemi });
    // all'AI solo il senso: gli elenchi con codici e nomi li vede l'utente nelle schede
    return JSON.stringify({ nota: "L'utente vede già queste schede, con i dettagli e i pulsanti per risolvere. Non ripeterle: di' da dove partire e perché.", problemi: problemi.map((p) => ({ gravita: p.gravita, titolo: p.id === "scadenze" ? "Scadenze superate" : p.titolo, spiegazione: p.spiegazione, casi: p.righe.length })) });
  }
  if (nome === "resi_in_corso") {
    const { data, error } = await c.db.from("q_resi").select("id, cod_clt, motivo, stato, lavorazione, tech_apparato, giacenza, scadenza").eq("in_corso", true).order("giacenza", { ascending: false }).limit(100);
    if (error) throw new Error("Lettura non riuscita.");
    return JSON.stringify((data as Record<string, string | number | null>[]).map((r) => m.riga(r)));
  }
  if (nome === "gara") {
    if (!meseValido(vero.mese)) throw new Error("Mese non valido.");
    const d = await garaDelMese(c.db, vero.mese);
    if (!d) return "Nessuna gara configurata in questo mese.";
    const r = calcola(d.gara, d.voci, d.inserimenti, d.giornaliero, d.giorni, d.soglie);
    return JSON.stringify({ ...r, operatori: r.operatori.map((o) => ({ ...o, nome: m.token("PERSONA", o.nome) })), giorni_lavorati: d.giorni, obiettivo: d.gara.target_punti, soglie: d.soglie, voci: d.voci.map((v) => ({ nome: v.nome, gruppo: `${v.area} ${v.segmento}`, punti: v.punteggio * (v.raddoppio ? 2 : 1) })) });
  }
  if (nome === "turni") {
    if (!giornoValido(vero.da) || !giornoValido(vero.a)) throw new Error("Date non valide.");
    const [t, p, k] = await Promise.all([c.db.from("turni").select("data, profile_id, codice").gte("data", vero.da).lte("data", vero.a).order("data").limit(500),
      c.db.from("profiles").select("id, nome").eq("attivo", true), c.db.from("turni_codici").select("codice, nome, ore, lavoro")]);
    if (t.error || p.error || k.error) throw new Error("Lettura non riuscita.");
    // malattie e permessi non escono: all'AI risultano come assenza
    return JSON.stringify({ persone: p.data.map((x) => ({ id: x.id, nome: m.token("PERSONA", String(x.nome)) })), codici: k.data.filter((x) => x.codice !== "MA" && x.codice !== "PE"),
      turni: t.data.map((x) => (x.codice === "MA" || x.codice === "PE" ? { ...x, codice: "ASSENTE" } : x)) });
  }
  if (nome === "proponi") {
    const proposte = (Array.isArray(vero.proposte) ? vero.proposte : []).map((x) => controllaProposta(x, c.ruolo)).filter((x): x is Proposta => x !== null).slice(0, 6);
    if (!proposte.length) throw new Error("Nessuna proposta valida: controlla id, date e campi.");
    c.manda({ t: "proposte", proposte });
    return `Mostrate ${proposte.length} proposte. L'utente decide se confermarle.`;
  }
  throw new Error("Strumento sconosciuto.");
}

/** Nomi da nascondere nella domanda: chi lavora in negozio e i clienti che hanno una delle parole scritte. */
async function nomiNoti(db: Client, domanda: string) {
  const parole = [...new Set(domanda.match(/\p{L}{3,}/gu) ?? [])].slice(0, 30);
  const [persone, operatori, clienti, vendite] = await Promise.all([
    db.from("profiles").select("nome"), db.from("opzioni").select("valore").eq("lista", "operatore"),
    parole.length ? db.from("clienti").select("nome").or(parole.map((p) => `nome.ilike."%${p}%"`).join(",")).limit(100) : { data: [] as { nome: string }[] },
    parole.length ? db.from("diario").select("cliente").or(parole.map((p) => `cliente.ilike."%${p}%"`).join(",")).limit(100) : { data: [] as { cliente: string }[] },
  ]);
  const inClienti = new Set([...(clienti.data ?? []).map((c) => String(c.nome)), ...(vendite.data ?? []).map((v) => String(v.cliente))].flatMap((n) => n.toLowerCase().match(/\p{L}{3,}/gu) ?? []));
  return [...(persone.data ?? []).map((x) => ({ tipo: "PERSONA", nome: String(x.nome) })), ...(operatori.data ?? []).map((x) => ({ tipo: "PERSONA", nome: String(x.valore) })),
    ...parole.filter((p) => inClienti.has(p.toLowerCase())).map((nome) => ({ tipo: "CLIENTE", nome }))].filter((x) => x.nome.length > 1);
}

/** Senza chiave o con l'AI spenta: diagnosi e domande sui dati funzionano lo stesso. */
export async function rispondiSenzaAI(domanda: string, c: Contesto) {
  const d = domanda.toLowerCase();
  if (/problem|controll|diagnos|cosa (devo|c'è|non va)|da fare|priorit|anomal|quadra|risolv|sistem|situazione/.test(d)) {
    const problemi = await diagnosi(c.db);
    c.manda({ t: "problemi", problemi });
    c.manda({ t: "testo", testo: problemi.length ? `Ho controllato gli ultimi 14 giorni: ${problemi.filter((p) => p.gravita !== "info").length} cose da sistemare, in ordine di urgenza.` : "Ho controllato gli ultimi 14 giorni: è tutto in ordine." });
    return;
  }
  const r = interpretaConRegole(domanda, FONTE_PAGINA[c.pagina] ?? null, oggi());
  const piano: Piano | null = validaPiano(conTesto(r), c.ruolo);
  if (!piano || (!r.fonteCerta && r.ignote.length > 2)) {
    c.manda({ t: "testo", testo: "Senza l'AI capisco domande sui dati, come \"chi ha fatto più ricariche ieri\" o \"chiusure con ammanco questo mese\", e \"cosa non va\" per il controllo completo. Per i ragionamenti liberi un admin può attivare l'AI in Impostazioni." });
    return;
  }
  c.manda({ t: "tabella", titolo: domanda, piano, risultato: await esegui(c.db, piano) });
  c.manda({ t: "testo", testo: r.ignote.length ? `Ho cercato come testo: ${r.ignote.join(" ")}. Se non è quello che volevi, apri la tabella e cambia i filtri.` : "Ecco i dati." });
}

export async function rispondiConAI(domanda: string, storia: { ruolo: "utente" | "assistente"; testo: string }[], mappa: [string, string][], negozio: string, c: Contesto, chiave: string) {
  const m = new Maschera(mappa);
  const mascherata = m.testo(domanda, await nomiNoti(c.db, domanda));
  const messaggi: { role: "user" | "assistant"; content: unknown }[] = [...storia.map((x) => ({ role: x.ruolo === "utente" ? "user" as const : "assistant" as const, content: x.testo })), { role: "user", content: mascherata }];
  const system = [{ type: "text", text: istruzioni(c, negozio), cache_control: { type: "ephemeral" } }];
  const scadenza = AbortSignal.timeout(110_000);
  let entrata = 0, uscita = 0, risposta = "";

  for (let giro = 0; giro < 10; giro++) {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST", signal: scadenza, cache: "no-store", headers: { "content-type": "application/json", "x-api-key": chiave, "anthropic-version": "2023-06-01" },
      body: JSON.stringify({ model: process.env.AI_MODEL_ASSISTENTE || "claude-sonnet-5-6", max_tokens: 8000, system, tools: STRUMENTI, output_config: { effort: c.config.livello }, messages: messaggi }),
    });
    if (!r.ok) {
      const errore = await r.json().then((x) => x?.error as { type?: string; message?: string } | undefined, () => undefined);
      // il motivo tecnico del rifiuto, mai la domanda né i dati: cifre e testi fra virgolette vengono tolti
      console.error("Assistente", r.status, errore?.type, (errore?.message ?? "").replace(/"[^"]*"|'[^']*'/g, "…").replace(/\d{5,}/g, "…").slice(0, 240));
      const finito = r.status === 402 || errore?.type === "billing_error" || /credit balance/i.test(errore?.message ?? "");
      const motivo = r.status === 401 ? "La chiave AI non è valida: un admin deve controllarla su Vercel." : finito ? "Il credito AI è a zero: un admin può ricaricarlo nella Claude Console."
        : r.status === 429 || r.status === 529 ? "Il servizio AI è occupato in questo momento." : "Il servizio AI non ha risposto.";
      if (giro === 0) { // niente ancora mostrato: si risponde lo stesso, senza AI
        c.manda({ t: "testo", testo: `${motivo} Intanto ti rispondo con le regole interne.` });
        await rispondiSenzaAI(domanda, c);
        return;
      }
      c.manda({ t: "errore", testo: `${motivo} Riprova più tardi.` });
      break;
    }
    const corpo = await r.json() as { content: Blocco[]; stop_reason: string; usage?: Record<string, number> };
    entrata += (corpo.usage?.input_tokens ?? 0) + (corpo.usage?.cache_creation_input_tokens ?? 0) + (corpo.usage?.cache_read_input_tokens ?? 0);
    uscita += corpo.usage?.output_tokens ?? 0;
    const scritto = corpo.content.filter((b) => b.type === "text").map((b) => b.text ?? "").join("").trim();
    const richieste = corpo.content.filter((b) => b.type === "tool_use");

    if (corpo.stop_reason !== "tool_use" || !richieste.length) {
      if (scritto) { risposta += (risposta ? "\n\n" : "") + scritto; c.manda({ t: "testo", testo: m.svela(scritto) }); }
      if (corpo.stop_reason === "refusal") c.manda({ t: "errore", testo: "L'assistente non può rispondere a questa richiesta." });
      else if (corpo.stop_reason === "max_tokens") c.manda({ t: "errore", testo: "La risposta era troppo lunga e si è interrotta. Prova con una domanda più precisa." });
      else if (!scritto && !risposta) risposta = "(schede mostrate)";
      break;
    }
    // la cronologia di questa richiesta va rimandata identica, ragionamento compreso
    messaggi.push({ role: "assistant", content: corpo.content });
    const esiti = [];
    for (const b of richieste) {
      c.manda({ t: "passo", testo: PASSI[b.name ?? ""] ?? "Lavoro sui dati" });
      try { esiti.push({ type: "tool_result", tool_use_id: b.id, content: await usaStrumento(b.name ?? "", b.input, c, m) }); }
      catch (e) { esiti.push({ type: "tool_result", tool_use_id: b.id, is_error: true, content: e instanceof Error ? e.message : "Errore" }); }
    }
    messaggi.push({ role: "user", content: esiti });
    if (giro === 9) c.manda({ t: "errore", testo: "Mi servirebbero troppi passaggi. Dividi la richiesta in due." });
  }
  await c.db.rpc("registra_uso", { entrata, uscita });
  c.manda({ t: "fine", domanda: mascherata, risposta: risposta || "(nessuna risposta)", mappa: m.mappa });
}
