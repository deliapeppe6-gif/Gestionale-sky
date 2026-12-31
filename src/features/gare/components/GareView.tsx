"use client";

import { useOptimistic, useState } from "react";
import { usaPermesso } from "@/features/preferenze/Contesto";
import { Chip } from "@/components/ui/Chip";
import { Drawer } from "@/components/ui/Drawer";
import { Numero } from "@/components/ui/Numero";
import { Scala } from "@/components/ui/Scala";
import { useAzione } from "@/lib/useAzione";
import { consolida, salvaGiorno, salvaQuantita } from "../actions";
import { calcola, CAMPI_GIORNO, righeGara, scatto, valore, type Gara, type Giorno, type Inserimento, type Soglia, type Voce } from "../model";
import { ConfigGara } from "./ConfigGara";

const num = (n: number) => new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 }).format(n);
type Azione = { ins: Inserimento } | { giorno: Giorno };

export function GareView({ dati, operatori, giornoIniziale, ultimoGiorno, admin }: {
  dati: { gara: Gara; soglie: Soglia[]; voci: Voce[]; inserimenti: Inserimento[]; giornaliero: Giorno[]; giorni: number };
  operatori: string[]; giornoIniziale: string; ultimoGiorno: string; admin: boolean;
}) {
  const { gara, soglie, voci } = dati;
  const { inCorso, errore, esegui } = useAzione();
  const [stato, ottimista] = useOptimistic({ ins: dati.inserimenti, giorni: dati.giornaliero }, (s, a: Azione) => "ins" in a
    ? { ...s, ins: [...s.ins.filter((i) => !(i.voce_id === a.ins.voce_id && i.data === a.ins.data && i.operatore === a.ins.operatore)), a.ins] }
    : { ...s, giorni: [...s.giorni.filter((g) => g.data !== a.giorno.data), a.giorno] });
  const [giorno, setGiorno] = useState(giornoIniziale);
  const [operatore, setOperatore] = useState(operatori[0] ?? "");
  const puoInserire = usaPermesso("gare_inserisci");
  const [scheda, setScheda] = useState<"inserisci" | "report" | "simula">(puoInserire ? "inserisci" : "report");
  const [prova, setProva] = useState<Record<number, number>>({});
  const [config, setConfig] = useState(false);

  const c = calcola(gara, voci, stato.ins, stato.giorni, dati.giorni, soglie);
  const ferma = gara.consolidata;
  const gruppi = [...new Set(voci.map((v) => `${v.area} ${v.segmento}`))];
  const g = stato.giorni.find((x) => x.data === giorno) ?? { data: giorno, mnp: 0, no_mnp: 0, bundle: 0, extra_cinema_sport: 0, extra_calcio_uhd: 0 };

  function aggiorna(v: Voce, campo: "quantita" | "quantita_ko", passo: number) {
    const ora = stato.ins.find((i) => i.voce_id === v.id && i.data === giorno && i.operatore === operatore)
      ?? { voce_id: v.id, data: giorno, operatore, quantita: 0, quantita_ko: 0 };
    const nuovo = { ...ora, [campo]: ora[campo] + passo };
    if (nuovo.quantita < 0 || nuovo.quantita_ko < 0 || nuovo.quantita_ko > nuovo.quantita) return;
    esegui(() => salvaQuantita(nuovo), () => ottimista({ ins: nuovo }));
  }

  const provati = voci.reduce((s, v) => s + (prova[v.id] ?? 0) * valore(v), 0);
  const simulato = scatto(c.totale + provati, soglie);

  return (
    <div className="space-y-4">
      {ferma && <p className="rounded-2xl bg-giallo p-3 font-semibold">Mese consolidato: i dati sono in sola lettura.</p>}
      <section className="pannello space-y-3 p-4">
        <p><strong className="titolo text-5xl"><Numero valore={c.totale} /></strong> punti. {c.prossima
          ? <>Ne mancano <strong>{num(c.mancano)}</strong> alla soglia {c.prossima.livello}.</> : "Siete in cima alla scala."}</p>
        <Scala soglie={soglie} punti={c.totale} proiezione={c.proiezionePunti} />
        <dl className="grid grid-cols-3 gap-px overflow-hidden rounded-2xl bg-linea">
          {([["Punti", c.totale, gara.target_punti, c.proiezionePunti], ["SIM", c.sim, gara.target_sim, c.proiezioneSim],
            ["Bundle", c.bundle, gara.target_bundle, c.proiezioneBundle]] as const).map(([k, v, obiettivo, p]) => (
            <div key={k} className="bg-carta p-3">
              <dt className="text-sm">{k}</dt>
              <dd><strong className="text-xl">{num(v)}</strong>{obiettivo > 0 && ` su ${num(obiettivo)}`}
                {obiettivo > 0 && <span className="mt-1 block h-3 rounded-full bg-fondo"><span className="block h-3 rounded-full bg-azione transition-[width] duration-500" style={{ width: `${Math.min(100, (v / obiettivo) * 100)}%` }} /></span>}
                <span className="mt-1 block text-sm">Proiezione {p === null ? "non disponibile" : num(p)}</span></dd>
            </div>
          ))}
        </dl>
        <p className="text-sm">Proiezione su {dati.giorni} giorni lavorati{gara.giorni_override ? " (impostati a mano)" : ""} e {gara.base_proiezione} giorni di mese.</p>
      </section>

      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <Chip titolo="Vista" valore={scheda} scegli={setScheda} voci={[...(puoInserire ? [{ valore: "inserisci" as const, testo: "Inserisci" }] : []), { valore: "report", testo: "Report" }, { valore: "simula", testo: "Simula" }]} />
        <a className="bottone-chiaro" href={`/gare/export?mese=${gara.mese.slice(0, 7)}&formato=xlsx`} download>Excel</a>
        <a className="bottone-chiaro" href={`/gare/export?mese=${gara.mese.slice(0, 7)}&formato=csv`} download>CSV</a>
        <button className="bottone-chiaro" onClick={() => { setScheda("report"); setTimeout(() => window.print(), 100); }}>Stampa</button>
        {admin && !ferma && <button className="bottone-chiaro" onClick={() => setConfig(true)}>Punteggi e soglie</button>}
        {admin && <button className="bottone-chiaro" disabled={inCorso} onClick={() =>
          (ferma || confirm("Consolidare il mese? Nessuno potrà modificarlo finché un admin non lo riapre.")) && esegui(() => consolida(gara.mese, !ferma))}>
          {ferma ? "Riapri mese" : "Consolida mese"}</button>}
      </div>
      {errore && <p role="alert" className="text-errore">{errore}</p>}

      {scheda === "inserisci" && (
        <>
          <div className="flex flex-wrap items-end gap-3">
            <label><span className="etichetta">Giorno</span>
              <input className="campo" type="date" min={gara.mese} max={ultimoGiorno} value={giorno}
                onChange={(e) => e.target.value >= gara.mese && e.target.value <= ultimoGiorno && setGiorno(e.target.value)} /></label>
            <Chip titolo="Operatore" valore={operatore} scegli={setOperatore} voci={operatori.map((o) => ({ valore: o, testo: o }))} />
          </div>
          {gruppi.map((nome) => (
            <section key={nome}>
              <h2 className="mb-1 font-bold">{nome}</h2>
              <ul className="divide-y divide-linea pannello">
                {voci.filter((v) => `${v.area} ${v.segmento}` === nome).map((v) => {
                  const i = stato.ins.find((x) => x.voce_id === v.id && x.data === giorno && x.operatore === operatore);
                  return (
                    <li key={v.id} className="flex flex-wrap items-center gap-2 px-3 py-1">
                      <span className="min-w-32 flex-1">{v.nome}<span className="block text-sm">{num(valore(v))} punti{v.raddoppio && ", raddoppio"}</span></span>
                      <Conta nome={v.nome} n={i?.quantita ?? 0} fermo={ferma} cambia={(p) => aggiorna(v, "quantita", p)} />
                      <span className="text-sm font-semibold text-errore">KO</span>
                      <Conta nome={`${v.nome} KO`} n={i?.quantita_ko ?? 0} fermo={ferma || !i?.quantita} cambia={(p) => aggiorna(v, "quantita_ko", p)} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
          <section>
            <h2 className="mb-1 font-bold">Totali del giorno, tutto il negozio</h2>
            <ul className="divide-y divide-linea pannello">
              {CAMPI_GIORNO.map(([k, titolo]) => (
                <li key={k} className="flex items-center gap-2 px-3 py-1"><span className="flex-1">{titolo}</span>
                  <Conta nome={titolo} n={g[k]} fermo={ferma} cambia={(p) => {
                    const nuovo = { ...g, [k]: g[k] + p };
                    if (nuovo[k] >= 0) esegui(() => salvaGiorno(nuovo), () => ottimista({ giorno: nuovo }));
                  }} /></li>
              ))}
            </ul>
          </section>
        </>
      )}

      {scheda === "report" && (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            <Elenco titolo="Punti per area" righe={[...c.gruppi, ...(c.extra ? [{ nome: "Extra", punti: c.extra }] : [])]} />
            <Elenco titolo="Punti per operatore" righe={c.operatori.map((o) => ({ nome: `${o.nome}, ${o.pezzi} pezzi`, punti: o.punti }))} />
          </div>
          <div className="overflow-x-auto pannello">
            <table className="w-full text-left text-sm">
              <thead className="bg-notte text-white"><tr>{["Voce", "Gruppo", "Punti", "Pezzi", "KO", "Totale"].map((h, i) => <th key={h} className={`px-3 py-3 ${i > 1 ? "text-right" : ""}`}>{h}</th>)}</tr></thead>
              <tbody>{righeGara(voci, stato.ins).map((r) => (
                <tr key={r.area + r.segmento + r.nome} className="border-b border-linea even:bg-fondo">
                  <td className="px-3 py-2">{r.nome}</td><td className="px-3">{r.area} {r.segmento}</td>
                  <td className="px-3 text-right">{num(r.punteggio)}{r.raddoppio && " ×2"}</td><td className="px-3 text-right">{r.quantita}</td>
                  <td className="px-3 text-right">{r.ko || ""}</td><td className="px-3 text-right font-bold">{num(r.punti)}</td></tr>
              ))}</tbody>
            </table>
          </div>
        </>
      )}

      {scheda === "simula" && (
        <section className="space-y-3">
          <div className="sticky top-0 z-10 rounded-2xl bg-notte p-4 text-white" role="status">
            <p className="titolo text-4xl"><Numero valore={c.totale + provati} /> punti{provati > 0 && `, ${num(provati)} in più`}</p>
            <p>{simulato.raggiunta && simulato.raggiunta.livello > (c.raggiunta?.livello ?? 0) && <strong className="spunta mr-2 inline-block rounded-full bg-giallo px-3 py-1 text-inchiostro">Saliresti alla soglia {simulato.raggiunta.livello}</strong>}{simulato.prossima ? `Mancherebbero ${num(simulato.mancano)} punti alla soglia ${simulato.prossima.livello}.` : "Arriveresti alla soglia massima."}</p>
          </div>
          <p>Aggiungi vendite ipotetiche: non viene salvato niente. Accanto trovi quante ne servirebbero, da sole, per il prossimo scatto.</p>
          <ul className="divide-y divide-linea pannello">
            {voci.filter((v) => valore(v) > 0).map((v) => (
              <li key={v.id} className="flex items-center gap-3 px-3 py-1">
                <span className="flex-1">{v.nome}<span className="block text-sm">{v.area} {v.segmento}, {num(valore(v))} punti</span></span>
                {simulato.prossima && <span className="text-sm">ne servono {Math.ceil(Math.round((simulato.mancano / valore(v)) * 1000) / 1000)}</span>}
                <Conta nome={`${v.nome} ipotetici`} n={prova[v.id] ?? 0} fermo={false} cambia={(p) => setProva((x) => ({ ...x, [v.id]: Math.max(0, (x[v.id] ?? 0) + p) }))} />
              </li>
            ))}
          </ul>
          {provati > 0 && <button className="bottone-chiaro" onClick={() => setProva({})}>Azzera simulazione</button>}
        </section>
      )}

      {config && <Drawer titolo="Punteggi e soglie" chiudi={() => setConfig(false)}>
        <ConfigGara gara={gara} soglie={soglie} voci={voci} fatto={() => setConfig(false)} /></Drawer>}
    </div>
  );
}

function Conta({ nome, n, fermo, cambia }: { nome: string; n: number; fermo: boolean; cambia: (passo: number) => void }) {
  return (
    <span className="flex items-center">
      <button className="premi size-12 rounded-full bg-azione/10 text-2xl font-bold text-azione disabled:opacity-30" aria-label={`Togli ${nome}`} disabled={fermo || n === 0} onClick={() => cambia(-1)}>−</button>
      <span key={n} className="spunta w-10 text-center text-xl font-bold">{n}</span>
      <button className="premi size-12 rounded-full bg-azione/10 text-2xl font-bold text-azione disabled:opacity-30" aria-label={`Aggiungi ${nome}`} disabled={fermo} onClick={() => cambia(1)}>+</button>
    </span>
  );
}

function Elenco({ titolo, righe }: { titolo: string; righe: { nome: string; punti: number }[] }) {
  const max = Math.max(1, ...righe.map((r) => r.punti));
  return (
    <section className="pannello p-4"><h2 className="mb-2 font-bold">{titolo}</h2>
      {righe.length === 0 && <p>Ancora nessun inserimento.</p>}
      <ul className="space-y-2">{righe.map((r) => (
        <li key={r.nome}><span className="flex justify-between"><span>{r.nome}</span><strong>{num(r.punti)}</strong></span>
          <span className="block h-3 rounded-full bg-fondo"><span className="block h-3 rounded-full bg-azione transition-[width] duration-500" style={{ width: `${(r.punti / max) * 100}%` }} /></span></li>
      ))}</ul></section>
  );
}
