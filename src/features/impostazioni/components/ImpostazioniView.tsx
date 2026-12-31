"use client";

import { useState } from "react";
import { Account, Aspetto, Lavoro, Navigazione } from "./Personali";
import { SezioneAssistente, SezioneAvvisi, SezioneNegozio, SezionePermessi, SezionePersone, SezionePrivacy, SezioneRegole, SezioneSicurezza, SezioneTurni, SezioneVoci, type DatiAdmin } from "./Amministrazione";

type Nome = "aspetto" | "navigazione" | "lavoro" | "account" | "negozio" | "persone" | "permessi" | "voci" | "regole" | "turni" | "avvisi" | "assistente" | "privacy" | "sicurezza";
/** Le parole aggiuntive servono alla ricerca: si trova una voce anche senza conoscerne il nome esatto. */
const SEZIONI: { id: Nome; titolo: string; gruppo: "Per te" | "Negozio"; parole: string }[] = [
  { id: "aspetto", titolo: "Aspetto", gruppo: "Per te", parole: "tema scuro chiaro notte colore testo grande caratteri spazio righe compatto animazioni" },
  { id: "navigazione", titolo: "Dashboard e menu", gruppo: "Per te", parole: "pagina iniziale home barra in basso pulsanti riquadri widget ordine" },
  { id: "lavoro", titolo: "Modo di lavorare", gruppo: "Per te", parole: "operatore proposto pagamento contanti pos vista griglia elenco bacheca" },
  { id: "account", titolo: "Account", gruppo: "Per te", parole: "password esci dispositivi uscita accesso" },
  { id: "negozio", titolo: "Negozio", gruppo: "Negozio", parole: "nome apertura chiusura giorni domenica" },
  { id: "persone", titolo: "Persone", gruppo: "Negozio", parole: "utenti ruoli admin staff sospendi attiva nuovo collega" },
  { id: "permessi", titolo: "Permessi", gruppo: "Negozio", parole: "staff può modificare esportare excel cassa clienti vendite" },
  { id: "voci", titolo: "Voci dei menu", gruppo: "Negozio", parole: "operatori categorie promo proposte tag montesanto motivi lavorazioni apparati disdetta" },
  { id: "regole", titolo: "Regole", gruppo: "Negozio", parole: "parametri soglie fondo cassa tolleranza giorni reso scadenze credito ricariche copertura" },
  { id: "turni", titolo: "Tipi di turno", gruppo: "Negozio", parole: "codici mattina pomeriggio spezzato ferie ore" },
  { id: "avvisi", titolo: "Avvisi", gruppo: "Negozio", parole: "controllo automatico notifiche ammanco doppie gara" },
  { id: "assistente", titolo: "Assistente AI", gruppo: "Negozio", parole: "intelligenza artificiale limite consumo istruzioni claude chiave" },
  { id: "privacy", titolo: "Dati e privacy", gruppo: "Negozio", parole: "backup registro cancellare anonimizzare conservazione gdpr copia" },
  { id: "sicurezza", titolo: "Sicurezza", gruppo: "Negozio", parole: "controlli chiavi server europa database" },
];

export function ImpostazioniView({ operatori, admin, iniziale }: { operatori: string[]; admin: DatiAdmin | null; iniziale: string | null }) {
  const mie = SEZIONI.filter((s) => admin || s.gruppo === "Per te");
  const [scelta, setScelta] = useState<Nome>(mie.find((s) => s.id === iniziale)?.id ?? "aspetto");
  const [cerca, setCerca] = useState("");
  const parole = cerca.toLowerCase().split(/\s+/).filter(Boolean);
  const visibili = mie.filter((s) => parole.every((p) => `${s.titolo} ${s.parole}`.toLowerCase().includes(p)));
  const apri = (id: Nome) => { setScelta(id); window.history.replaceState(null, "", `/impostazioni?s=${id}`); window.scrollTo({ top: 0 }); };

  return (
    <div className="gap-7 sm:flex">
      <nav aria-label="Sezioni delle impostazioni" className="mb-5 shrink-0 sm:sticky sm:top-4 sm:mb-0 sm:h-fit sm:w-52">
        <input className="campo mb-3" type="search" aria-label="Cerca nelle impostazioni" placeholder="Cerca" value={cerca} onChange={(e) => setCerca(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && visibili[0]) apri(visibili[0].id); }} />
        {!cerca && <select className="campo sm:hidden" aria-label="Sezione" value={scelta} onChange={(e) => apri(e.target.value as Nome)}>{mie.map((s) => <option key={s.id} value={s.id}>{s.titolo}</option>)}</select>}
        <div className={cerca ? "" : "hidden sm:block"}>
          {visibili.length === 0 && <p className="px-3 text-sm">Nessuna impostazione trovata. Prova con un&apos;altra parola.</p>}
          {(["Per te", "Negozio"] as const).map((g) => visibili.some((s) => s.gruppo === g) && (
            <div key={g} className="mb-3"><p className="px-3 text-sm text-tenue">{g}</p>
              {visibili.filter((s) => s.gruppo === g).map((s) => <button key={s.id} aria-current={s.id === scelta ? "page" : undefined} onClick={() => apri(s.id)}
                className={`premi block min-h-11 w-full rounded-lg px-3 text-left font-medium ${s.id === scelta ? "bg-azione/14 text-azione" : ""}`}>{s.titolo}</button>)}</div>
          ))}
        </div>
      </nav>
      <div className="min-w-0 max-w-3xl flex-1">
        {scelta === "aspetto" && <Aspetto />}
        {scelta === "navigazione" && <Navigazione />}
        {scelta === "lavoro" && <Lavoro operatori={operatori} />}
        {scelta === "account" && <Account />}
        {admin && <>
          {scelta === "negozio" && <SezioneNegozio d={admin} />}
          {scelta === "persone" && <SezionePersone d={admin} />}
          {scelta === "permessi" && <SezionePermessi d={admin} />}
          {scelta === "voci" && <SezioneVoci d={admin} />}
          {scelta === "regole" && <SezioneRegole d={admin} />}
          {scelta === "turni" && <SezioneTurni d={admin} />}
          {scelta === "avvisi" && <SezioneAvvisi d={admin} />}
          {scelta === "assistente" && <SezioneAssistente d={admin} />}
          {scelta === "privacy" && <SezionePrivacy d={admin} />}
          {scelta === "sicurezza" && <SezioneSicurezza d={admin} />}
        </>}
      </div>
    </div>
  );
}
