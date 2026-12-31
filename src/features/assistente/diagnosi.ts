import "server-only";
import type { createClient } from "@/lib/supabase/server";
import { limitiMese, oggi as adesso, spostaGiorni } from "@/lib/date";
import { leggiNegozio } from "@/features/impostazioni/model";
import type { Problema, Proposta } from "./tipi";

type Client = Awaited<ReturnType<typeof createClient>>;
const euro = (n: number) => new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" }).format(n);
const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 1 }).format(n);
const breve = (d: string) => d.slice(8) + "/" + d.slice(5, 7);
const scadenza = (titolo: string, data: string, priorita: "ALTA" | "NORMALE" = "NORMALE", note = ""): Proposta =>
  ({ titolo: "Crea un promemoria", dettaglio: [titolo, `Per il ${breve(data)}`], azione: { tipo: "crea_scadenza", titolo, scadenza: data, categoria: "ALTRO", priorita, note } });

type Vendita = { id: string; data: string; operatore: string; tipo: string; importo: number; contanti: number; pos: number; altro_metodo: string | null; esito: string | null; cellulare: string | null; created_at: string };

/** Controllo completo del negozio, fatto con regole e calcoli: non usa l'AI e non manda dati fuori. */
export async function diagnosi(db: Client): Promise<Problema[]> {
  const oggi = adesso();
  const da = spostaGiorni(oggi, -14);
  const mese = oggi.slice(0, 7);
  const { inizio, fineEsclusa } = limitiMese(mese);
  const [vendite, chiusure, resi, scadenze, turni, codici, gara, soglie, doppi, ricariche, impostato, par, conf] = await Promise.all([
    db.from("diario").select("id, data, operatore, tipo, importo, contanti, pos, altro_metodo, esito, cellulare, created_at").gte("data", da).order("data").order("id").limit(1000),
    db.from("chiusure").select("data, differenza").gte("data", da).order("data"),
    db.from("q_resi").select("id, cod_clt, motivo, stato, giacenza, scadenza").eq("in_corso", true).order("giacenza", { ascending: false }).limit(500),
    db.from("promemoria").select("id, titolo, scadenza, priorita").is("fatto_il", null).not("scadenza", "is", null).order("scadenza").limit(300),
    db.from("turni").select("data, codice").gte("data", oggi).lte("data", spostaGiorni(oggi, 6)),
    db.from("turni_codici").select("codice, lavoro"),
    db.from("v_gara_avanzamento").select("*").eq("mese", inizio).maybeSingle(),
    db.from("gara_soglie").select("livello, punti_min").eq("mese", inizio).order("livello"),
    db.from("q_clienti").select("id", { count: "exact", head: true }).eq("duplicato", true),
    db.from("v_ricariche_mensili").select("mese, saldo_attuale").lte("mese", inizio).order("mese", { ascending: false }).limit(1),
    db.from("ricariche_mesi").select("mese").limit(1),
    db.from("parametri").select("chiave, valore"),
    db.from("impostazioni").select("chiave, valore").in("chiave", ["avvisi", "negozio"]),
  ]);
  if ([vendite, chiusure, resi, scadenze, turni, codici, gara, soglie, doppi, ricariche, impostato, par, conf].some((r) => r.error)) throw new Error("Controllo non riuscito.");

  const p = (k: string, base: number) => Number(par.data?.find((x) => x.chiave === k)?.valore ?? base);
  const spenti = (conf.data?.find((x) => x.chiave === "avvisi")?.valore ?? {}) as Record<string, boolean>;
  const chiuso = leggiNegozio(conf.data?.find((x) => x.chiave === "negozio")?.valore).chiuso;
  const righe = (vendite.data ?? []).map((v) => ({ ...v, importo: Number(v.importo), contanti: Number(v.contanti), pos: Number(v.pos) })) as Vendita[];
  const esito: Problema[] = [];
  const segnala = (gruppo: string, x: Problema) => { if (spenti[gruppo] !== false) esito.push(x); };

  // 1. giorni lavorati senza chiusura
  const chiusi = new Set((chiusure.data ?? []).map((c) => String(c.data)));
  const mancanti = [...new Set(righe.map((v) => v.data))].filter((d) => d < oggi && !chiusi.has(d));
  if (mancanti.length) segnala("chiusure", { id: "chiusure", gravita: "alta", titolo: mancanti.length === 1 ? `Manca la chiusura del ${breve(mancanti[0])}` : `Mancano ${mancanti.length} chiusure cassa`,
    spiegazione: "In questi giorni ci sono vendite ma nessuna chiusura registrata: i totali del mese non sono completi.",
    righe: mancanti.map((d) => { const v = righe.filter((x) => x.data === d && x.tipo === "VENDITA" && x.esito !== "KO"); return `${breve(d)}: ${v.length} vendite, contanti ${euro(v.reduce((s, x) => s + x.contanti, 0))}, POS ${euro(v.reduce((s, x) => s + x.pos, 0))}`; }),
    proposte: [scadenza(`Inserire le chiusure mancanti: ${mancanti.map(breve).join(", ")}`, oggi, "ALTA")], link: { testo: "Apri le chiusure", href: "/cassa" } });

  // 2. differenze di cassa, con la causa più probabile
  const tolleranza = p("tolleranza_cassa", 1);
  for (const c of chiusure.data ?? []) {
    const d = c.differenza === null ? 0 : Number(c.differenza);
    if (Math.abs(d) <= tolleranza) continue;
    const giorno = righe.filter((v) => v.data === c.data && v.tipo === "VENDITA");
    const pari = (n: number) => Math.abs(n - Math.abs(d)) <= tolleranza;
    const cause = giorno.flatMap((v): string[] => {
      const chi = `${v.operatore}, ${euro(v.importo)}`;
      if (d > 0 && v.esito === "KO" && pari(v.importo)) return [`Vendita segnata KO (${chi}): forse era stata incassata`];
      if (d > 0 && v.esito !== "KO" && !v.contanti && !v.pos && !v.altro_metodo && pari(v.importo)) return [`Vendita "non incassata" (${chi}): forse sono entrati contanti`];
      if (d > 0 && v.esito !== "KO" && pari(v.pos)) return [`Vendita segnata POS (${chi}): forse pagata in contanti`];
      if (d < 0 && v.esito !== "KO" && pari(v.contanti)) return [`Vendita segnata contanti (${chi}): forse pagata con il POS, o battuta due volte`];
      return [];
    });
    segnala("differenze", { id: `diff-${c.data}`, gravita: Math.abs(d) >= 20 ? "alta" : "media", titolo: `${d < 0 ? "Ammanco" : "Eccedenza"} di ${euro(Math.abs(d))} il ${breve(String(c.data))}`,
      spiegazione: cause.length ? "Confrontando con le vendite di quel giorno, queste spiegherebbero da sole la differenza:" : "Nessuna singola vendita spiega la differenza: controlla resto, fondo iniziale, uscite e versamento.",
      righe: [...new Set(cause)].slice(0, 4), proposte: [scadenza(`Verificare la cassa del ${breve(String(c.data))}: ${euro(d)}`, spostaGiorni(oggi, 1), "ALTA", cause.slice(0, 4).join("\n"))], link: { testo: "Apri le chiusure", href: "/cassa" } });
  }

  // 3. vendite registrate due volte
  const doppie = righe.filter((v, i) => v.tipo === "VENDITA" && v.cellulare && v.esito !== "KO" && righe.findIndex((x) =>
    x.tipo === "VENDITA" && x.esito !== "KO" && x.data === v.data && x.importo === v.importo && x.cellulare === v.cellulare) < i);
  if (doppie.length) segnala("doppie", { id: "doppie", gravita: "media", titolo: doppie.length === 1 ? "Una vendita sembra registrata due volte" : `${doppie.length} vendite sembrano registrate due volte`,
    spiegazione: "Stesso numero, stesso importo, stesso giorno. Se è un errore, un admin può eliminare la riga in più.",
    righe: doppie.slice(0, 5).map((v) => `${breve(v.data)}, ${v.operatore}, ${euro(v.importo)}`), proposte: [], link: { testo: "Apri le vendite", href: "/diario" } });

  // 4. credito per le ricariche
  const ultimo = ricariche.data?.[0];
  if (impostato.data?.length && ultimo) {
    const saldo = Number(ultimo.saldo_attuale);
    const usate = righe.filter((v) => v.tipo === "VENDITA" && v.esito !== "KO");
    const giorniVendita = new Set(usate.map((v) => v.data)).size;
    const media = giorniVendita ? usate.reduce((s, v) => s + v.importo, 0) / giorniVendita : 0;
    const autonomia = media ? saldo / media : Infinity;
    if (autonomia < p("giorni_autonomia_credito", 3)) segnala("credito", { id: "credito", gravita: autonomia < 1 ? "alta" : "media", titolo: `Credito ricariche per ${autonomia < 1 ? "meno di un giorno" : Math.round(autonomia) === 1 ? "circa un giorno" : `circa ${num(autonomia)} giorni`}`,
      spiegazione: `Il saldo è ${euro(saldo)} e in media ne servono ${euro(media)} al giorno. Per una settimana tranquilla servirebbe un carico di circa ${euro(Math.max(50, Math.ceil((media * 7 - saldo) / 50) * 50))}.`,
      righe: [], proposte: [scadenza("Caricare il credito ricariche", oggi, "ALTA", `Saldo ${euro(saldo)}`)], link: { testo: "Apri le vendite", href: "/diario" } });
  }

  // 5. resi fermi
  const limite = p("giorni_scadenza_reso", 7);
  const fermi = (resi.data ?? []).filter((r) => Number(r.giacenza) > limite);
  if (fermi.length) {
    const daPrendere = fermi.filter((r) => r.stato === "APERTO");
    segnala("resi", { id: "resi", gravita: fermi.some((r) => Number(r.giacenza) > limite * 2) ? "alta" : "media", titolo: fermi.length === 1 ? `Un reso è fermo da oltre ${limite} giorni` : `${fermi.length} resi fermi da oltre ${limite} giorni`,
      spiegazione: `Il più vecchio aspetta da ${fermi[0].giacenza} giorni.`, righe: fermi.slice(0, 6).map((r) => `${r.cod_clt}, ${r.motivo}, ${String(r.stato).toLowerCase().replace("_", " ")}, ${r.giacenza} giorni`),
      proposte: daPrendere.length ? [{ titolo: daPrendere.length === 1 ? "Prendi in carico" : `Prendi in carico ${daPrendere.length} resi`, dettaglio: daPrendere.slice(0, 8).map((r) => `${r.cod_clt}: da aperto a in lavorazione`),
        azione: { tipo: "stato_resi", ids: daPrendere.slice(0, 50).map((r) => String(r.id)), stato: "IN_LAVORAZIONE", motivo: "" } }] : [scadenza(`Sollecitare ${fermi.length} resi fermi`, spostaGiorni(oggi, 1))],
      link: { testo: "Apri i resi", href: "/resi" } });
  }

  // 6. scadenze superate
  const scadute = (scadenze.data ?? []).filter((s) => String(s.scadenza) < oggi);
  if (scadute.length) segnala("scadenze", { id: "scadenze", gravita: "alta", titolo: scadute.length === 1 ? `Scaduta: ${scadute[0].titolo}` : `${scadute.length} scadenze superate`,
    spiegazione: "Se sono già state fatte, puoi segnarle tutte insieme.", righe: scadute.slice(0, 6).map((s) => `${s.titolo}, ${breve(String(s.scadenza))}`),
    proposte: [{ titolo: scadute.length === 1 ? "Segna come fatta" : "Segna tutte come fatte", dettaglio: scadute.map((s) => String(s.titolo)), azione: { tipo: "completa_scadenze", ids: scadute.map((s) => String(s.id)) } }], link: { testo: "Apri le scadenze", href: "/checklist" } });

  // 7. turni scoperti nei prossimi 7 giorni (solo se i turni si usano)
  if (turni.data?.length) {
    const lavora = new Set((codici.data ?? []).filter((c) => c.lavoro).map((c) => c.codice));
    const minimo = p("copertura_minima", 1);
    const scoperti = Array.from({ length: 7 }, (_, i) => spostaGiorni(oggi, i)).filter((d) => !chiuso.includes(new Date(`${d}T12:00:00Z`).getUTCDay()) && turni.data.filter((t) => t.data === d && lavora.has(t.codice)).length < minimo);
    if (scoperti.length) segnala("turni", { id: "turni", gravita: "media", titolo: `Turni scoperti: ${scoperti.map(breve).join(", ")}`, spiegazione: `In questi giorni ${minimo === 1 ? "non c'è nessuno assegnato" : `ci sono meno di ${minimo} persone`}.`,
      righe: [], proposte: [], link: { testo: "Apri i turni", href: "/turni" } });
  }

  // 8. gara: quanto serve al giorno per il prossimo gradino
  if (gara.data) {
    const punti = Number(gara.data.punti_totali);
    const prossima = (soglie.data ?? []).find((s) => Number(s.punti_min) > punti);
    const restano = Math.round((Date.parse(fineEsclusa) - Date.parse(oggi)) / 86_400_000);
    if (prossima && restano > 0) {
      const manca = Number(prossima.punti_min) - punti;
      const proiezione = gara.data.proiezione_punti === null ? null : Number(gara.data.proiezione_punti);
      const arriva = proiezione !== null && proiezione >= Number(prossima.punti_min);
      segnala("gara", { id: "gara", gravita: "info", titolo: arriva ? `Gara: con questo ritmo prendete la soglia ${prossima.livello}` : `Gara: ${num(manca)} punti alla soglia ${prossima.livello}`,
        spiegazione: `Siete a ${num(punti)} punti. ${restano === 1 ? "Resta solo oggi" : `Restano ${restano} giorni, oggi compreso`}: servono ${num(manca / restano)} punti al giorno.`, righe: [], proposte: [], link: { testo: "Apri il simulatore", href: "/gare" } });
    }
  }

  // 9. schede doppie
  if (doppi.count) segnala("clienti", { id: "clienti", gravita: "info", titolo: `${doppi.count} schede cliente con dati uguali`, spiegazione: "Unendole lo storico di ogni persona resta in un posto solo.", righe: [], proposte: [], link: { testo: "Apri i clienti", href: "/clienti" } });

  const peso = { alta: 0, media: 1, info: 2 };
  return esito.sort((a, b) => peso[a.gravita] - peso[b.gravita]);
}
