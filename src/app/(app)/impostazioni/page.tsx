import { Titolo } from "@/components/ui/Sezione";
import type { Opzione } from "@/features/impostazioni/actions";
import { ImpostazioniView, type Controllo, type Utente } from "@/features/impostazioni/components/ImpostazioniView";
import { requireAdmin } from "@/lib/auth";

export default async function Impostazioni() {
  const { supabase, utente } = await requireAdmin();
  const [utenti, opzioni, parametri, codici, sicurezza] = await Promise.all([
    supabase.from("profiles").select("id, nome, ruolo, attivo").order("nome"),
    supabase.from("opzioni").select("id, lista, valore, ordine, attivo, escludi_cassa, escludi_saldo").order("ordine").order("valore"),
    supabase.from("parametri").select("chiave, valore, descrizione").order("descrizione"),
    supabase.from("turni_codici").select("codice, nome, ore").order("ordine"),
    supabase.rpc("stato_sicurezza"),
  ]);
  if (utenti.error || opzioni.error || parametri.error || codici.error) throw new Error("Lettura delle impostazioni non riuscita.");

  const problemi = (sicurezza.data ?? []) as { controllo: string; dettaglio: string }[];
  // una chiave segreta con prefisso NEXT_PUBLIC_ finirebbe nel browser di chiunque
  const esposte = Object.entries(process.env).filter(([k, v]) => k.startsWith("NEXT_PUBLIC_") && /^(sk-|sb_secret_)/.test(v ?? "")).map(([k]) => k);
  const regione = process.env.VERCEL_REGION ?? "";
  const controlli: Controllo[] = [
    { nome: "Accesso al database", ok: !sicurezza.error && !problemi.length, dettaglio: sicurezza.error ? "Controllo non riuscito: ricarica la pagina."
      : problemi.length ? problemi.map((p) => `${p.controllo}: ${p.dettaglio}`).join("; ") : "Tutte le tabelle sono protette e chiuse a chi non ha fatto login." },
    { nome: "Chiavi segrete", ok: !esposte.length, dettaglio: esposte.length ? `Esposte al browser: ${esposte.join(", ")}. Rimuovile e rigenera le chiavi.` : "Nessuna chiave segreta nelle variabili pubbliche." },
    { nome: "Server in Europa", ok: /^(fra|cdg|arn|dub)/.test(regione), dettaglio: regione ? `L'app gira nella regione ${regione}. La regione del database si controlla in Supabase.` : "Regione non rilevata." },
    { nome: "Assistente AI", ok: true, dettaglio: process.env.ANTHROPIC_API_KEY ? "Attivo: riceve solo la domanda, con codici fiscali, P. IVA, telefoni ed email nascosti. I nomi non vengono nascosti." : "Spento: Chiedi ai dati usa le regole interne." },
    { nome: "Registrazione pubblica", ok: false, dettaglio: "Da qui non si può verificare. In Supabase, Authentication, controlla che le nuove registrazioni siano disattivate." },
  ];

  return (
    <>
      <Titolo testo="Impostazioni" />
      <ImpostazioniView io={utente.id} utenti={utenti.data as Utente[]} opzioni={opzioni.data as Opzione[]} controlli={controlli}
        parametri={parametri.data.map((p) => ({ chiave: String(p.chiave), descrizione: String(p.descrizione), valore: Number(p.valore) }))}
        codici={codici.data.map((c) => ({ codice: String(c.codice), nome: String(c.nome), ore: Number(c.ore) }))} />
    </>
  );
}
