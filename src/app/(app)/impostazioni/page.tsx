import { Titolo } from "@/components/ui/Sezione";
import { chiaveAI } from "@/features/assistente/chiave";
import { leggiConfig } from "@/features/assistente/tipi";
import type { Opzione } from "@/features/impostazioni/actions";
import type { Controllo, DatiAdmin, Utente } from "@/features/impostazioni/components/Amministrazione";
import { ImpostazioniView } from "@/features/impostazioni/components/ImpostazioniView";
import { leggiConservazione, leggiNegozio } from "@/features/impostazioni/model";
import { requireStaff } from "@/lib/auth";
import { oggi } from "@/lib/date";

type Db = Awaited<ReturnType<typeof requireStaff>>["supabase"];

/** Letti solo per gli admin: allo staff questi dati non arrivano nemmeno nella pagina. */
async function datiAdmin(db: Db, io: string): Promise<DatiAdmin> {
  const [utenti, opzioni, parametri, codici, sicurezza, permessi, gruppi, uso] = await Promise.all([
    db.from("profiles").select("id, nome, ruolo, attivo").order("nome"),
    db.from("opzioni").select("id, lista, valore, ordine, attivo, escludi_cassa, escludi_saldo").order("ordine").order("valore"),
    db.from("parametri").select("chiave, valore, descrizione").order("descrizione"),
    db.from("turni_codici").select("codice, nome, ore, lavoro").order("ordine").order("codice"),
    db.rpc("stato_sicurezza"),
    db.from("permessi").select("chiave, titolo, concesso").order("ordine"),
    db.from("impostazioni").select("chiave, valore"),
    db.from("assistente_uso").select("richieste, token_in, token_out").eq("mese", `${oggi().slice(0, 7)}-01`),
  ]);
  if (utenti.error || opzioni.error || parametri.error || codici.error || permessi.error || gruppi.error || uso.error) throw new Error("Lettura delle impostazioni non riuscita.");

  const problemi = (sicurezza.data ?? []) as { controllo: string; dettaglio: string }[];
  // una chiave segreta con prefisso NEXT_PUBLIC_ finirebbe nel browser di chiunque
  const esposte = Object.entries(process.env).filter(([k, v]) => k.startsWith("NEXT_PUBLIC_") && /^(sk-|sb_secret_)/.test(v ?? "")).map(([k]) => k);
  const regione = process.env.VERCEL_REGION ?? "";
  const gruppo = (k: string) => gruppi.data.find((g) => g.chiave === k)?.valore as unknown;
  const controlli: Controllo[] = [
    { nome: "Accesso al database", ok: !sicurezza.error && !problemi.length, dettaglio: sicurezza.error ? "Controllo non riuscito: ricarica la pagina."
      : problemi.length ? problemi.map((p) => `${p.controllo}: ${p.dettaglio}`).join("; ") : "Tutte le tabelle sono protette e chiuse a chi non ha fatto login." },
    { nome: "Chiavi segrete", ok: !esposte.length, dettaglio: esposte.length ? `Esposte al browser: ${esposte.join(", ")}. Rimuovile e rigenera le chiavi.` : "Nessuna chiave segreta nelle variabili pubbliche." },
    { nome: "Server in Europa", ok: /^(fra|cdg|arn|dub)/.test(regione), dettaglio: regione ? `L'app gira nella regione ${regione}. La regione del database si controlla in Supabase.` : "Regione non rilevata." },
    { nome: "Registrazione pubblica", ok: false, dettaglio: "Da qui non si può verificare. In Supabase, Authentication, controlla che le nuove registrazioni siano disattivate." },
  ];
  const somma = (k: "richieste" | "token_in" | "token_out") => uso.data.reduce((s, u) => s + Number(u[k]), 0);
  return {
    io, utenti: utenti.data as Utente[], opzioni: opzioni.data as Opzione[], controlli,
    parametri: parametri.data.map((p) => ({ chiave: String(p.chiave), descrizione: String(p.descrizione), valore: Number(p.valore) })),
    codici: codici.data.map((c) => ({ codice: String(c.codice), nome: String(c.nome), ore: Number(c.ore), lavoro: Boolean(c.lavoro) })),
    permessi: permessi.data.map((p) => ({ chiave: String(p.chiave), titolo: String(p.titolo), concesso: Boolean(p.concesso) })),
    negozio: leggiNegozio(gruppo("negozio")), avvisi: (gruppo("avvisi") ?? {}) as Record<string, boolean>, assistente: leggiConfig(gruppo("assistente")), conservazione: leggiConservazione(gruppo("conservazione")),
    uso: { richieste: somma("richieste"), entrata: somma("token_in"), uscita: somma("token_out") }, chiaveAI: chiaveAI() !== null,
  };
}

export default async function Impostazioni({ searchParams }: { searchParams: Promise<{ s?: string }> }) {
  const { s } = await searchParams;
  const { supabase, utente } = await requireStaff();
  const [operatori, admin] = await Promise.all([
    supabase.from("opzioni").select("valore").eq("lista", "operatore").eq("attivo", true).order("ordine"),
    utente.ruolo === "admin" ? datiAdmin(supabase, utente.id) : null,
  ]);
  return (
    <>
      <Titolo testo="Impostazioni" />
      <ImpostazioniView key={s ?? ""} iniziale={s ?? null} operatori={(operatori.data ?? []).map((o) => String(o.valore))} admin={admin} />
    </>
  );
}
