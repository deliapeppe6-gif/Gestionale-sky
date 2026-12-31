"use client";

import { useRouter } from "next/navigation";
import { useOptimistic, useState } from "react";
import { Anello } from "@/components/ui/Anello";
import { Chip } from "@/components/ui/Chip";
import { usaPermesso } from "@/features/preferenze/Contesto";
import { Vuoto } from "@/components/ui/Vuoto";
import { Drawer } from "@/components/ui/Drawer";
import { dataLunga, dataOra } from "@/lib/date";
import { useAzione } from "@/lib/useAzione";
import { completa, eliminaScadenza, salvaScadenza, salvaVoce, spunta } from "../actions";
import { CATEGORIE, minuscolo, ordina, RICORRENZE, situazione, TIPI, type Scadenza, type Spunta, type VoceCheck } from "../model";

type Persona = { id: string; nome: string };
type Filtro = "aperte" | "scadute" | "vicine" | "fatte";

export function ChecklistView({ giorno, oggi, limite, voci, spunte, scadenze, persone, io, admin, nuova }: {
  giorno: string; oggi: string; limite: string; voci: VoceCheck[]; spunte: Spunta[]; scadenze: Scadenza[]; persone: Persona[]; io: string; admin: boolean; nuova: boolean;
}) {
  const router = useRouter();
  const { errore, esegui } = useAzione();
  const [fatte, segna] = useOptimistic(spunte, (a: Spunta[], x: { id: number; fatta: boolean }) =>
    x.fatta ? [...a, { voce_id: x.id, fatto_il: new Date().toISOString(), autore: io }] : a.filter((s) => s.voce_id !== x.id));
  const [lista, segnaScadenza] = useOptimistic(scadenze, (a: Scadenza[], x: { id: string; fatta: boolean }) =>
    a.map((s) => (s.id === x.id ? { ...s, fatto_il: x.fatta ? new Date().toISOString() : null } : s)));
  const [filtro, setFiltro] = useState<Filtro>("aperte");
  const puoScadenze = usaPermesso("scadenze_gestisci");
  const [aperta, setAperta] = useState<Scadenza | "nuova" | "voci" | null>(nuova ? "nuova" : null);

  const attive = voci.filter((v) => v.attivo);
  const conta = (q: string) => lista.filter((s) => situazione(s, oggi, limite) === q).length;
  const visibili = lista.filter((s) => (filtro === "aperte" ? !s.fatto_il : situazione(s, oggi, limite) === filtro)).sort(ordina);

  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <label><span className="etichetta">Giorno</span>
            <input className="campo" type="date" max={oggi} value={giorno} onChange={(e) => e.target.value && router.push(`/checklist?giorno=${e.target.value}`)} /></label>
          {admin && <button className="bottone-chiaro" onClick={() => setAperta("voci")}>Modifica voci</button>}
        </div>
        {errore && <p role="alert" className="text-errore">{errore}</p>}
        <div className="grid gap-4 lg:grid-cols-3">
          {TIPI.map(([tipo, titolo]) => {
            const mie = attive.filter((v) => v.tipo === tipo);
            const n = mie.filter((v) => fatte.some((s) => s.voce_id === v.id)).length;
            return (
              <div key={tipo} className="pannello">
                <h2 className="flex items-center justify-between gap-3 p-4 text-xl font-bold">{titolo}<Anello fatto={n} su={mie.length} /></h2>
                {mie.length === 0 && <p className="p-3">Nessuna voce.</p>}
                <ul className="divide-y divide-linea">{mie.map((v) => {
                  const s = fatte.find((x) => x.voce_id === v.id);
                  return (
                    <li key={v.id}><label className="flex min-h-14 items-center gap-3 px-4 py-2 active:bg-fondo">
                      <input type="checkbox" className="size-7" checked={Boolean(s)} onChange={() => esegui(() => spunta(v.id, giorno, !s), () => segna({ id: v.id, fatta: !s }))} />
                      <span className={s ? "text-inchiostro/60" : "font-semibold"}>{v.titolo}{s && <span className="block text-sm">{s.autore}, {dataOra(s.fatto_il)}</span>}</span></label></li>
                  );
                })}</ul>
              </div>
            );
          })}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-xl font-bold">Scadenze</h2>{puoScadenze && <button className="bottone" onClick={() => setAperta("nuova")}>Nuova scadenza</button>}</div>
        <Chip<Filtro> titolo="Mostra" valore={filtro} scegli={setFiltro} voci={[{ valore: "aperte", testo: "Da fare" }, { valore: "scadute", testo: `Scadute ${conta("scadute")}` },
          { valore: "vicine", testo: `In arrivo ${conta("vicine")}` }, { valore: "fatte", testo: "Completate" }]} />
        {visibili.length === 0 ? <Vuoto icona="ok" titolo={filtro === "fatte" ? "Ancora niente di completato" : "Niente in scadenza"} /> : (
          <ul className="divide-y divide-linea pannello">{visibili.map((s) => {
            const st = situazione(s, oggi, limite);
            return (
              <li key={s.id} className="flex items-center gap-3 px-3">
                <input type="checkbox" className="size-7" aria-label={`Completa ${s.titolo}`} checked={Boolean(s.fatto_il)}
                  onChange={() => esegui(() => completa(s.id, !s.fatto_il), () => segnaScadenza({ id: s.id, fatta: !s.fatto_il }), undefined, s.fatto_il ? undefined : "Scadenza completata")} />
                <button className="min-h-16 min-w-0 flex-1 py-2 text-left" onClick={() => setAperta(s)}>
                  <span className="block font-semibold">{s.titolo}</span>
                  <span className="block text-sm">{[minuscolo(s.categoria), s.scadenza && dataLunga(s.scadenza), s.ricorrenza && `si ripete, ${s.ricorrenza.toLowerCase()}`,
                    persone.find((p) => p.id === s.assegnato_a)?.nome].filter(Boolean).join(", ")}</span></button>
                {s.priorita === "ALTA" && !s.fatto_il && <span className="rounded-md bg-errore/15 px-2 py-0.5 text-sm font-medium text-errore">Alta</span>}
                {st === "scadute" && <span className="rounded-md bg-errore px-2 py-0.5 text-sm font-medium text-su">Scaduta</span>}
                {st === "vicine" && <span className="rounded-md bg-giallo px-2 py-0.5 text-sm font-medium">In arrivo</span>}
              </li>
            );
          })}</ul>
        )}
      </section>

      {aperta === "voci" && <Drawer titolo="Voci della checklist" chiudi={() => setAperta(null)}><Voci voci={voci} /></Drawer>}
      {aperta && aperta !== "voci" && (
        <Drawer titolo={aperta === "nuova" ? "Nuova scadenza" : "Scadenza"} chiudi={() => setAperta(null)}>
          <FormScadenza iniziale={aperta === "nuova" ? null : aperta} persone={persone} admin={admin} fatto={() => setAperta(null)} /></Drawer>
      )}
    </div>
  );
}

function FormScadenza({ iniziale, persone, admin, fatto }: { iniziale: Scadenza | null; persone: Persona[]; admin: boolean; fatto: () => void }) {
  const [s, setS] = useState<Scadenza>(iniziale ?? { id: "", categoria: "FATTURA", titolo: "", scadenza: null, fatto_il: null, priorita: "NORMALE",
    assegnato_a: null, ricorrenza: null, note: null, link: null, updated_at: "" });
  const { inCorso, errore, esegui } = useAzione();
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaScadenza(s, !iniziale), undefined, fatto, "Scadenza salvata"); }}>
      <label className="block"><span className="etichetta">Cosa scade</span><input className="campo" required maxLength={160} value={s.titolo} onChange={(e) => setS({ ...s, titolo: e.target.value })} /></label>
      <Chip titolo="Categoria" valore={s.categoria} scegli={(x) => setS({ ...s, categoria: x })} voci={CATEGORIE.map((c) => ({ valore: c, testo: minuscolo(c) }))} />
      <label className="block"><span className="etichetta">Data</span><input className="campo" type="date" value={s.scadenza ?? ""} onChange={(e) => setS({ ...s, scadenza: e.target.value || null })} /></label>
      <Chip titolo="Priorità" valore={s.priorita} scegli={(x) => setS({ ...s, priorita: x })} voci={[{ valore: "ALTA", testo: "Alta" }, { valore: "NORMALE", testo: "Normale" }, { valore: "BASSA", testo: "Bassa" }]} />
      <Chip titolo="Si ripete" valore={s.ricorrenza ?? ""} scegli={(x) => setS({ ...s, ricorrenza: x || null })} voci={[{ valore: "", testo: "Mai" }, ...RICORRENZE.map((r) => ({ valore: r, testo: minuscolo(r) }))]} />
      <label className="block"><span className="etichetta">Assegnata a</span>
        <select className="campo" value={s.assegnato_a ?? ""} onChange={(e) => setS({ ...s, assegnato_a: e.target.value || null })}>
          <option value="">Nessuno</option>{persone.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label className="block"><span className="etichetta">Note</span><textarea className="campo py-2" rows={3} maxLength={1000} value={s.note ?? ""} onChange={(e) => setS({ ...s, note: e.target.value })} /></label>
      <label className="block"><span className="etichetta">Link a un documento</span><input className="campo" type="url" placeholder="https://" value={s.link ?? ""} onChange={(e) => setS({ ...s, link: e.target.value })} /></label>
      {iniziale?.link && <a className="font-semibold text-azione underline" href={iniziale.link} target="_blank" rel="noopener noreferrer">Apri il documento</a>}
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone w-full" disabled={inCorso}>{inCorso ? "Salvataggio" : "Salva scadenza"}</button>
      {admin && iniziale && <button type="button" className="min-h-12 w-full font-semibold text-errore" disabled={inCorso}
        onClick={() => confirm("Eliminare questa scadenza?") && esegui(() => eliminaScadenza(iniziale.id), undefined, fatto)}>Elimina</button>}
    </form>
  );
}

function Voci({ voci }: { voci: VoceCheck[] }) {
  const { inCorso, errore, esegui } = useAzione();
  const [tipo, setTipo] = useState<VoceCheck["tipo"]>("APERTURA");
  const [titolo, setTitolo] = useState("");
  return (
    <div className="space-y-4">
      <form className="pannello space-y-3 p-3" onSubmit={(e) => { e.preventDefault(); esegui(() => salvaVoce({ id: null, tipo, titolo, ordine: voci.length + 1, attivo: true }), undefined, () => setTitolo("")); }}>
        <Chip<VoceCheck["tipo"]> titolo="Momento" valore={tipo} scegli={setTipo} voci={TIPI.map(([v, t]) => ({ valore: v, testo: t }))} />
        <label className="block"><span className="etichetta">Nuova voce</span><input className="campo" required maxLength={120} value={titolo} onChange={(e) => setTitolo(e.target.value)} /></label>
        <button className="bottone w-full" disabled={inCorso}>Aggiungi voce</button>
      </form>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <ul className="pannello divide-y divide-linea">{voci.map((v) => (
        <li key={v.id} className="flex items-center gap-3 px-3 py-1"><span className={`flex-1 ${v.attivo ? "" : "line-through"}`}>{v.titolo}<span className="block text-sm">{TIPI.find(([t]) => t === v.tipo)?.[1]}</span></span>
          <button className="min-h-12 px-2 font-semibold text-azione" disabled={inCorso} onClick={() => esegui(() => salvaVoce({ ...v, attivo: !v.attivo }))}>{v.attivo ? "Disattiva" : "Riattiva"}</button></li>
      ))}</ul>
    </div>
  );
}
