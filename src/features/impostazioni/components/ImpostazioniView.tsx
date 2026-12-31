"use client";

import Link from "next/link";
import { useState } from "react";
import { Chip } from "@/components/ui/Chip";
import type { Ruolo } from "@/config/menu";
import { useAzione } from "@/lib/useAzione";
import { salvaOpzione, salvaOreCodice, salvaParametro, salvaUtente, type Opzione } from "../actions";

export type Utente = { id: string; nome: string; ruolo: Ruolo; attivo: boolean };
export type Controllo = { nome: string; ok: boolean; dettaglio: string };
type Scheda = "utenti" | "voci" | "parametri" | "sicurezza";

const LISTE: [string, string][] = [["operatore", "Operatori"], ["categoria", "Categorie di vendita"], ["promo", "Promo"], ["proposta_comm", "Proposte commerciali"], ["tag", "Tag"],
  ["motivo", "Motivi reso"], ["lavorazione", "Lavorazioni"], ["tech_apparato", "Apparati"], ["motivo_disdetta", "Motivi disdetta"], ["motivo_sostituzione", "Motivi sostituzione"]];

export function ImpostazioniView({ io, utenti, opzioni, parametri, codici, controlli }: {
  io: string; utenti: Utente[]; opzioni: Opzione[]; parametri: { chiave: string; valore: number; descrizione: string }[];
  codici: { codice: string; nome: string; ore: number }[]; controlli: Controllo[];
}) {
  const [scheda, setScheda] = useState<Scheda>("utenti");
  return (
    <div className="space-y-4">
      <Chip<Scheda> titolo="Sezione" valore={scheda} scegli={setScheda} voci={[{ valore: "utenti", testo: "Utenti" }, { valore: "voci", testo: "Voci dei menu" },
        { valore: "parametri", testo: "Parametri" }, { valore: "sicurezza", testo: "Sicurezza e backup" }]} />
      {scheda === "utenti" && (
        <section className="space-y-3">
          <p>Per aggiungere una persona crea il suo utente in Supabase (Authentication, Users, Add user). Compare qui come sospesa: scrivi il nome e attivala.</p>
          {utenti.map((u) => <RigaUtente key={`${u.id}${u.ruolo}${u.attivo}${u.nome}`} u={u} mio={u.id === io} />)}
        </section>
      )}
      {scheda === "voci" && <Voci opzioni={opzioni} />}
      {scheda === "parametri" && (
        <div className="grid gap-4 lg:grid-cols-2">
          <section className="pannello p-4"><h2 className="mb-2 font-bold">Regole del negozio</h2>
            {parametri.map((p) => <Numero key={p.chiave} titolo={p.descrizione} valore={p.valore} salva={(n) => salvaParametro(p.chiave, n)} />)}</section>
          <section className="pannello p-4"><h2 className="mb-2 font-bold">Ore per codice turno</h2>
            {codici.map((c) => <Numero key={c.codice} titolo={`${c.codice} ${c.nome}`} valore={c.ore} salva={(n) => salvaOreCodice(c.codice, n)} />)}</section>
        </div>
      )}
      {scheda === "sicurezza" && (
        <section className="space-y-4">
          <ul className="pannello divide-y divide-linea">{controlli.map((c) => (
            <li key={c.nome} className="flex gap-3 p-3"><span className={`h-fit rounded-full px-3 py-1 text-sm font-semibold ${c.ok ? "bg-ok text-white" : "bg-giallo"}`}>{c.ok ? "A posto" : "Controlla"}</span>
              <span><strong className="block">{c.nome}</strong><span className="text-sm">{c.dettaglio}</span></span></li>
          ))}</ul>
          <div className="flex flex-wrap gap-2">
            <Link className="bottone" href="/impostazioni/registro">Registro modifiche</Link>
            <a className="bottone-chiaro" href="/impostazioni/backup" download>Scarica backup JSON</a></div>
          <p className="text-sm">Il backup contiene dati personali dei clienti: conservalo in un posto protetto. Il download viene scritto nel registro.</p>
        </section>
      )}
    </div>
  );
}

function RigaUtente({ u, mio }: { u: Utente; mio: boolean }) {
  const [nome, setNome] = useState(u.nome);
  const { inCorso, errore, esegui } = useAzione();
  return (
    <div className="pannello space-y-2 p-3">
      <div className="flex flex-wrap items-center gap-3">
        <input className="campo min-w-40 flex-1" aria-label="Nome" maxLength={60} disabled={mio} value={nome} onChange={(e) => setNome(e.target.value)} />
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${u.ruolo === "admin" ? "bg-inchiostro text-white" : "bg-linea"}`}>{u.ruolo}</span>
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${u.attivo ? "bg-ok text-white" : "bg-giallo"}`}>{u.attivo ? "attivo" : "sospeso"}</span>
        {mio ? <span className="text-sm">Sei tu</span> : <>
          {nome !== u.nome && <button className="bottone" disabled={inCorso} onClick={() => esegui(() => salvaUtente(u.id, nome, u.ruolo, u.attivo))}>Salva nome</button>}
          <button className="bottone-chiaro" disabled={inCorso} onClick={() => confirm(u.ruolo === "admin" ? `Togliere i poteri di admin a ${u.nome}?` : `Dare a ${u.nome} pieno controllo come admin?`) &&
            esegui(() => salvaUtente(u.id, nome, u.ruolo === "admin" ? "staff" : "admin", u.attivo))}>{u.ruolo === "admin" ? "Rendi staff" : "Rendi admin"}</button>
          <button className="bottone-chiaro" disabled={inCorso} onClick={() => (!u.attivo || confirm(`Sospendere ${u.nome}? Non potrà più entrare.`)) &&
            esegui(() => salvaUtente(u.id, nome, u.ruolo, !u.attivo))}>{u.attivo ? "Sospendi" : "Attiva"}</button></>}
      </div>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
    </div>
  );
}

function Voci({ opzioni }: { opzioni: Opzione[] }) {
  const [lista, setLista] = useState("operatore");
  const [testo, setTesto] = useState("");
  const { inCorso, errore, esegui } = useAzione();
  const mie = opzioni.filter((o) => o.lista === lista);
  return (
    <section className="space-y-3">
      <Chip titolo="Elenco" valore={lista} scegli={setLista} voci={LISTE.map(([v, t]) => ({ valore: v, testo: t }))} />
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaOpzione({ id: null, lista, valore: testo, ordine: mie.length + 1, attivo: true, escludi_cassa: false, escludi_saldo: false }), undefined, () => setTesto("")); }}>
        <input className="campo" aria-label="Nuova voce" placeholder="Nuova voce" required maxLength={60} value={testo} onChange={(e) => setTesto(e.target.value)} />
        <button className="bottone" disabled={inCorso}>Aggiungi</button></form>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <ul className="pannello divide-y divide-linea">{mie.map((o) => (
        <li key={o.id} className="flex flex-wrap items-center gap-3 px-3 py-1"><span className={`flex-1 ${o.attivo ? "" : "line-through"}`}>{o.valore}</span>
          {lista === "tag" && (["escludi_cassa", "escludi_saldo"] as const).map((k) => (
            <label key={k} className="flex min-h-12 items-center gap-2"><input type="checkbox" className="size-6" checked={o[k]} disabled={inCorso} onChange={() => esegui(() => salvaOpzione({ ...o, [k]: !o[k] }))} />
              {k === "escludi_cassa" ? "Fuori dalla cassa" : "Fuori dal saldo"}</label>))}
          <button className="min-h-12 px-2 font-semibold text-azione" disabled={inCorso} onClick={() => esegui(() => salvaOpzione({ ...o, attivo: !o.attivo }))}>{o.attivo ? "Disattiva" : "Riattiva"}</button></li>
      ))}</ul>
      <p className="text-sm">Una voce disattivata sparisce dai menu ma resta nelle righe già salvate.</p>
    </section>
  );
}

function Numero({ titolo, valore, salva }: { titolo: string; valore: number; salva: (n: number) => Promise<string | null> }) {
  const iniziale = String(valore).replace(".", ",");
  const [t, setT] = useState(iniziale);
  const { inCorso, errore, esegui } = useAzione();
  return (
    <form className="border-t border-linea py-2" onSubmit={(e) => { e.preventDefault(); esegui(() => salva(t.trim() ? Number(t.replace(",", ".")) : NaN)); }}>
      <label className="flex items-center gap-3"><span className="flex-1">{titolo}</span>
        <input className="campo w-24 text-right" inputMode="decimal" value={t} onChange={(e) => setT(e.target.value)} />
        <button className="bottone-chiaro" disabled={inCorso || t === iniziale}>Salva</button></label>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
    </form>
  );
}
