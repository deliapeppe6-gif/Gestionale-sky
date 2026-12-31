"use client";

import Link from "next/link";
import { useState } from "react";
import { Icona } from "@/components/ui/Icona";
import type { Ruolo } from "@/config/menu";
import type { ConfigAssistente } from "@/features/assistente/tipi";
import { useAzione } from "@/lib/useAzione";
import { clientiInattivi, ordinaOpzioni, pulisciRegistro, salvaCodiceTurno, salvaGruppo, salvaOpzione, salvaParametro, salvaPermesso, salvaUtente, type Opzione } from "../actions";
import { AVVISI, GIORNI, type Codice, type Conservazione, type Negozio, type Parametro, type Permesso } from "../model";
import { Gruppo, Interruttore, Modificabile, Segmenti, Voce } from "./Campi";

export type Utente = { id: string; nome: string; ruolo: Ruolo; attivo: boolean };
export type Controllo = { nome: string; ok: boolean; dettaglio: string };
export type DatiAdmin = {
  io: string; utenti: Utente[]; opzioni: Opzione[]; parametri: Parametro[]; codici: Codice[]; permessi: Permesso[]; controlli: Controllo[];
  negozio: Negozio; avvisi: Record<string, boolean>; assistente: ConfigAssistente; conservazione: Conservazione;
  uso: { richieste: number; entrata: number; uscita: number }; chiaveAI: boolean;
};

const Errore = ({ testo }: { testo: string | null }) => testo && <p role="alert" className="px-4 py-2 text-errore">{testo}</p>;
const numero = (t: string) => (t ? Number(t) : NaN);

export function SezioneNegozio({ d }: { d: DatiAdmin }) {
  const { inCorso, errore, esegui } = useAzione();
  return (
    <>
      <Gruppo titolo="Negozio"><Modificabile nome="Nome" testo="Compare nel menu e negli accessi" valore={d.negozio.nome} salva={(nome) => salvaGruppo("negozio", { ...d.negozio, nome })} /></Gruppo>
      <Gruppo titolo="Giorni di apertura" testo="Nei giorni di chiusura non arrivano avvisi per i turni scoperti.">
        {[1, 2, 3, 4, 5, 6, 0].map((g) => <Interruttore key={g} nome={GIORNI[g]} acceso={!d.negozio.chiuso.includes(g)} fermo={inCorso}
          cambia={(aperto) => esegui(() => salvaGruppo("negozio", { ...d.negozio, chiuso: aperto ? d.negozio.chiuso.filter((x) => x !== g) : [...d.negozio.chiuso, g] }), undefined, undefined, "Salvato")} />)}
        <Errore testo={errore} />
      </Gruppo>
    </>
  );
}

export function SezionePersone({ d }: { d: DatiAdmin }) {
  return (
    <>
      <Gruppo titolo="Persone" testo="Per aggiungerne una crea il suo utente in Supabase (Authentication, Users, Add user). Compare qui come sospesa: scrivi il nome e attivala.">
        {d.utenti.map((u) => <RigaUtente key={u.id} u={u} mio={u.id === d.io} />)}
      </Gruppo>
    </>
  );
}

function RigaUtente({ u, mio }: { u: Utente; mio: boolean }) {
  const { inCorso, errore, esegui } = useAzione();
  if (mio) return <Voce nome={`${u.nome} (tu)`} testo="Il tuo ruolo lo può cambiare solo un altro admin"><span className="font-medium">Admin</span></Voce>;
  return (
    <div className="py-1">
      <Modificabile nome={u.nome || "Senza nome"} testo={u.attivo ? "Può entrare" : "Sospeso: non può entrare"} valore={u.nome} salva={(nome) => salvaUtente(u.id, nome, u.ruolo, u.attivo)} />
      <div className="flex flex-wrap gap-2 px-4 pb-2">
        <button className="bottone-chiaro" disabled={inCorso} onClick={() => (!u.attivo || confirm(`Sospendere ${u.nome}? Non potrà più entrare.`)) && esegui(() => salvaUtente(u.id, u.nome, u.ruolo, !u.attivo), undefined, undefined, "Salvato")}>{u.attivo ? "Sospendi" : "Attiva"}</button>
        <button className="bottone-chiaro" disabled={inCorso} onClick={() => confirm(u.ruolo === "admin" ? `Togliere i poteri di admin a ${u.nome}?` : `Dare a ${u.nome} pieno controllo come admin?`) &&
          esegui(() => salvaUtente(u.id, u.nome, u.ruolo === "admin" ? "staff" : "admin", u.attivo), undefined, undefined, "Salvato")}>{u.ruolo === "admin" ? "Passa a staff" : "Rendi admin"}</button>
      </div>
      <Errore testo={errore} />
    </div>
  );
}

export function SezionePermessi({ d }: { d: DatiAdmin }) {
  const { inCorso, errore, esegui } = useAzione();
  return (
    <Gruppo titolo="Cosa può fare lo staff" testo="I blocchi valgono nel database, non solo nei pulsanti. Gli admin possono sempre tutto. Eliminare righe, punteggi e turni restano solo agli admin.">
      {d.permessi.map((p) => <Interruttore key={p.chiave} nome={p.titolo} acceso={p.concesso} fermo={inCorso} cambia={(v) => esegui(() => salvaPermesso(p.chiave, v), undefined, undefined, "Permesso aggiornato")} />)}
      <Errore testo={errore} />
    </Gruppo>
  );
}

const LISTE: [string, string][] = [["operatore", "Operatori"], ["categoria", "Categorie di vendita"], ["promo", "Promo"], ["proposta_comm", "Proposte commerciali"], ["tag", "Tag"],
  ["motivo", "Motivi del reso"], ["lavorazione", "Lavorazioni"], ["tech_apparato", "Apparati"], ["motivo_disdetta", "Motivi della disdetta"], ["motivo_sostituzione", "Motivi della sostituzione"]];

export function SezioneVoci({ d }: { d: DatiAdmin }) {
  const [lista, setLista] = useState("operatore");
  const [testo, setTesto] = useState("");
  const [modifica, setModifica] = useState<{ id: number; testo: string } | null>(null);
  const { inCorso, errore, esegui } = useAzione();
  const mie = d.opzioni.filter((o) => o.lista === lista);
  const sposta = (i: number, dove: number) => { const ids = mie.map((o) => o.id); [ids[i], ids[i + dove]] = [ids[i + dove], ids[i]]; esegui(() => ordinaOpzioni(ids)); };
  return (
    <>
      <label className="mb-4 block max-w-sm"><span className="etichetta">Menu da modificare</span><select className="campo" value={lista} onChange={(e) => { setLista(e.target.value); setModifica(null); }}>{LISTE.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
      <Gruppo titolo={LISTE.find(([v]) => v === lista)?.[1] ?? ""} testo="Una voce spenta sparisce dai menu ma resta nelle righe già salvate. Rinominarla vale solo per le righe nuove.">
        {mie.map((o, i) => (
          <div key={o.id} className="px-2 py-1">
            <div className="flex items-center gap-1">
              {modifica?.id === o.id ? (
                <form className="flex flex-1 gap-2 py-1" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaOpzione({ ...o, valore: modifica.testo }), undefined, () => setModifica(null), "Voce rinominata"); }}>
                  <input className="campo" aria-label="Nome della voce" autoFocus required maxLength={60} value={modifica.testo} onChange={(e) => setModifica({ id: o.id, testo: e.target.value })} /><button className="bottone" disabled={inCorso}>Salva</button></form>
              ) : <button className={`min-h-11 flex-1 px-2 text-left font-medium ${o.attivo ? "" : "text-tenue line-through"}`} onClick={() => setModifica({ id: o.id, testo: o.valore })}>{o.valore}</button>}
              <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === 0 || inCorso} aria-label={`Sposta su ${o.valore}`} onClick={() => sposta(i, -1)}><Icona nome="su" className="size-5" /></button>
              <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === mie.length - 1 || inCorso} aria-label={`Sposta giù ${o.valore}`} onClick={() => sposta(i, 1)}><Icona nome="giu" className="size-5" /></button>
              <button className="min-h-11 w-24 font-medium text-azione" disabled={inCorso} onClick={() => esegui(() => salvaOpzione({ ...o, attivo: !o.attivo }))}>{o.attivo ? "Spegni" : "Riaccendi"}</button>
            </div>
            {lista === "tag" && <div className="flex flex-wrap gap-x-5 px-2">{(["escludi_cassa", "escludi_saldo"] as const).map((k) => (
              <label key={k} className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="size-5" checked={o[k]} disabled={inCorso} onChange={() => esegui(() => salvaOpzione({ ...o, [k]: !o[k] }), undefined, undefined, "Salvato")} />{k === "escludi_cassa" ? "Fuori dalla cassa" : "Fuori dal saldo ricariche"}</label>))}</div>}
          </div>
        ))}
        <form className="flex gap-2 p-3" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaOpzione({ id: null, lista, valore: testo, ordine: mie.length + 1, attivo: true, escludi_cassa: false, escludi_saldo: false }), undefined, () => setTesto(""), "Voce aggiunta"); }}>
          <input className="campo" aria-label="Nuova voce" placeholder="Nuova voce" required maxLength={60} value={testo} onChange={(e) => setTesto(e.target.value)} /><button className="bottone" disabled={inCorso}>Aggiungi</button></form>
        <Errore testo={errore} />
      </Gruppo>
    </>
  );
}

const GRUPPI: [string, string[]][] = [["Cassa", ["fondo_cassa_standard", "tolleranza_cassa"]], ["Vendite e ricariche", ["giorni_autonomia_credito"]], ["Resi", ["giorni_scadenza_reso"]], ["Scadenze", ["giorni_avviso_scadenze"]], ["Turni", ["copertura_minima"]]];

export function SezioneRegole({ d }: { d: DatiAdmin }) {
  const noti = GRUPPI.flatMap(([, k]) => k);
  const gruppi: [string, Parametro[]][] = [...GRUPPI.map(([t, k]): [string, Parametro[]] => [t, d.parametri.filter((p) => k.includes(p.chiave))]), ["Altre regole", d.parametri.filter((p) => !noti.includes(p.chiave))]];
  return <>{gruppi.filter(([, p]) => p.length).map(([t, p]) => (
    <Gruppo key={t} titolo={t}>{p.map((x) => <Modificabile key={x.chiave} nome={x.descrizione} numero valore={String(x.valore).replace(".", ",")} salva={(v) => salvaParametro(x.chiave, numero(v))} />)}</Gruppo>))}</>;
}

export function SezioneTurni({ d }: { d: DatiAdmin }) {
  const vuoto = { codice: "", nome: "", ore: 0, lavoro: true };
  const [nuovo, setNuovo] = useState<Codice>(vuoto);
  const { inCorso, errore, esegui } = useAzione();
  return (
    <>
      <Gruppo titolo="Tipi di turno" testo="Le ore servono per i totali del mese. I turni in negozio contano per la copertura.">
        {d.codici.map((c) => (
          <div key={c.codice}>
            <Modificabile nome={`${c.codice}, ${c.nome}`} numero unita="ore" valore={String(c.ore).replace(".", ",")} salva={(v) => salvaCodiceTurno({ ...c, ore: numero(v) }, false)} />
            <label className="flex min-h-11 items-center gap-2 px-4 text-sm"><input type="checkbox" className="size-5" checked={c.lavoro} disabled={inCorso} onChange={() => esegui(() => salvaCodiceTurno({ ...c, lavoro: !c.lavoro }, false), undefined, undefined, "Salvato")} />In negozio</label>
          </div>
        ))}
      </Gruppo>
      <Gruppo titolo="Nuovo tipo di turno">
        <form className="flex flex-wrap items-end gap-3 p-4" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaCodiceTurno(nuovo, true), undefined, () => setNuovo(vuoto), "Turno aggiunto"); }}>
          <label><span className="etichetta">Sigla</span><input className="campo w-20 uppercase" required maxLength={3} pattern="[A-Za-z]{1,3}" value={nuovo.codice} onChange={(e) => setNuovo({ ...nuovo, codice: e.target.value })} /></label>
          <label className="min-w-40 flex-1"><span className="etichetta">Nome</span><input className="campo" required maxLength={40} value={nuovo.nome} onChange={(e) => setNuovo({ ...nuovo, nome: e.target.value })} /></label>
          <label><span className="etichetta">Ore</span><input className="campo w-20" type="number" min={0} max={24} step={0.25} value={nuovo.ore} onChange={(e) => setNuovo({ ...nuovo, ore: Number(e.target.value) })} /></label>
          <button className="bottone" disabled={inCorso}>Aggiungi</button></form>
        <Errore testo={errore} />
      </Gruppo>
    </>
  );
}

export function SezioneAvvisi({ d }: { d: DatiAdmin }) {
  const { inCorso, errore, esegui } = useAzione();
  return (
    <Gruppo titolo="Cosa controllare da solo" testo="Questi controlli compaiono in Dashboard, alla voce Da risolvere. Le soglie si cambiano in Regole.">
      {Object.entries(AVVISI).map(([k, [nome, testo]]) => <Interruttore key={k} nome={nome} testo={testo} acceso={d.avvisi[k] !== false} fermo={inCorso} cambia={(v) => esegui(() => salvaGruppo("avvisi", { ...d.avvisi, [k]: v }), undefined, undefined, v ? "Avviso acceso" : "Avviso spento")} />)}
      <Errore testo={errore} />
    </Gruppo>
  );
}

export function SezioneAssistente({ d }: { d: DatiAdmin }) {
  const { inCorso, errore, esegui } = useAzione();
  const c = d.assistente;
  const salva = (x: Partial<ConfigAssistente>) => salvaGruppo("assistente", { ...c, ...x });
  const n = (x: number) => new Intl.NumberFormat("it-IT").format(x);
  return (
    <>
      <Gruppo titolo="Assistente">
        <Voce nome="Stato" testo={d.chiaveAI ? "Chiave configurata sul server. Da qui non si può leggere." : "Manca la chiave ANTHROPIC_API_KEY su Vercel. Intanto rispondono il controllo automatico e le regole interne."}>
          <span className={`rounded-md px-2 py-0.5 text-sm font-medium ${d.chiaveAI && c.attivo ? "bg-ok/20" : "bg-giallo/30"}`}>{d.chiaveAI ? (c.attivo ? "AI attiva" : "AI spenta") : "Senza AI"}</span></Voce>
        <Interruttore nome="Usa l'intelligenza artificiale" testo="Spenta, nessun dato esce dal gestionale" acceso={c.attivo} fermo={inCorso} cambia={(attivo) => esegui(() => salva({ attivo }), undefined, undefined, "Salvato")} />
        <Segmenti nome="Quanto ragiona" testo="Di più è più preciso, ma più lento e costoso" valore={c.livello} scegli={(livello) => esegui(() => salva({ livello }), undefined, undefined, "Salvato")} voci={[{ valore: "low", testo: "Veloce" }, { valore: "medium", testo: "Normale" }, { valore: "high", testo: "Approfondito" }]} />
        <Modificabile nome="Limite di domande al mese" testo={`Usate questo mese: ${n(d.uso.richieste)}. Superato il limite rispondono le regole.`} numero valore={String(c.limite)} salva={async (v) => (Number.isInteger(numero(v)) && numero(v) >= 0 ? salva({ limite: numero(v) }) : "Scrivi un numero intero.")} />
        <Voce nome="Consumo del mese" testo={`${n(d.uso.entrata)} token letti, ${n(d.uso.uscita)} scritti. Il costo esatto è nella console Anthropic.`}><span /></Voce>
        <Errore testo={errore} />
      </Gruppo>
      <Gruppo titolo="Istruzioni del titolare"><Modificabile largo nome="Cosa deve sapere del negozio" testo="Per esempio: il corriere passa martedì e venerdì, spingiamo le proposte Fastweb. Non scrivere dati di clienti." valore={c.istruzioni} salva={(istruzioni) => salva({ istruzioni })} /></Gruppo>
      <Gruppo titolo="Cosa vede l'AI">
        <p className="p-4 text-sm">Riceve la domanda e le righe che servono per rispondere: date, importi, stati, motivi. Nomi, codici cliente, codici fiscali, telefoni, email, seriali e operatori diventano segnaposto prima di partire. Le note non vengono inviate. Un nome scritto in una domanda si nasconde solo se è già in archivio.</p>
      </Gruppo>
    </>
  );
}

export function SezionePrivacy({ d }: { d: DatiAdmin }) {
  const [trovati, setTrovati] = useState<number | null>(null);
  const { inCorso, errore, esegui } = useAzione();
  const c = d.conservazione;
  const inattivi = (prova: boolean) => esegui(async () => { const r = await clientiInattivi(c.mesiClienti, prova); if (!r.errore) setTrovati(prova ? r.quanti : null); return r.errore; }, undefined, undefined, prova ? undefined : "Dati personali cancellati");
  return (
    <>
      <Gruppo titolo="Copie e registro">
        <Voce nome="Backup completo" testo="File JSON con tutti i dati, anche personali: conservalo in un posto protetto"><a className="bottone-chiaro" href="/impostazioni/backup" download>Scarica</a></Voce>
        <Voce nome="Registro modifiche" testo="Chi ha cambiato cosa e quando, esportazioni comprese"><Link className="bottone-chiaro" href="/impostazioni/registro">Apri</Link></Voce>
      </Gruppo>
      <Gruppo titolo="Per quanto tempo si conservano i dati" testo="Niente si cancella da solo: scegli i limiti e poi avvia tu la pulizia.">
        <Modificabile nome="Clienti senza movimenti" testo="Dopo quanti mesi togliere i dati personali. Minimo 6." numero unita="mesi" valore={String(c.mesiClienti)} salva={async (v) => (Number.isInteger(numero(v)) && numero(v) >= 6 ? salvaGruppo("conservazione", { ...c, mesiClienti: numero(v) }) : "Il minimo è 6 mesi.")} />
        <Voce nome="Pulizia dei clienti" testo={trovati === null ? "Prima conta, poi decidi" : trovati === 0 ? "Nessun cliente oltre il limite" : `${trovati} clienti oltre il limite`}>
          {trovati ? <button className="bottone" disabled={inCorso} onClick={() => confirm(`Cancellare per sempre i dati personali di ${trovati} clienti? Restano solo i numeri. Non si può annullare.`) && inattivi(false)}>Cancella i dati di {trovati}</button>
            : <button className="bottone-chiaro" disabled={inCorso} onClick={() => inattivi(true)}>Conta</button>}</Voce>
        <Modificabile nome="Registro modifiche" testo="Minimo 30 giorni" numero unita="giorni" valore={String(c.giorniRegistro)} salva={async (v) => (Number.isInteger(numero(v)) && numero(v) >= 30 ? salvaGruppo("conservazione", { ...c, giorniRegistro: numero(v) }) : "Il minimo è 30 giorni.")} />
        <Voce nome="Pulizia del registro" testo={`Toglie le voci più vecchie di ${c.giorniRegistro} giorni`}><button className="bottone-chiaro" disabled={inCorso} onClick={() => confirm(`Cancellare per sempre le voci del registro più vecchie di ${c.giorniRegistro} giorni?`) && esegui(() => pulisciRegistro(c.giorniRegistro), undefined, undefined, "Registro pulito")}>Pulisci</button></Voce>
        <Errore testo={errore} />
      </Gruppo>
      <Gruppo titolo="Se un cliente chiede i suoi dati"><p className="p-4 text-sm">Apri la sua scheda in Clienti: trovi lo storico completo da mostrargli e, in fondo, Cancella i dati personali.</p></Gruppo>
    </>
  );
}

export function SezioneSicurezza({ d }: { d: DatiAdmin }) {
  return (
    <Gruppo titolo="Controlli di sicurezza" testo="Vengono rifatti ogni volta che apri questa pagina.">
      {d.controlli.map((c) => <Voce key={c.nome} nome={c.nome} testo={c.dettaglio}><span className={`rounded-md px-2 py-0.5 text-sm font-medium ${c.ok ? "bg-ok/20" : "bg-giallo/30"}`}>{c.ok ? "A posto" : "Controlla"}</span></Voce>)}
    </Gruppo>
  );
}
