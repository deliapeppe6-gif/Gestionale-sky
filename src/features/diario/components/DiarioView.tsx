"use client";

import { useRouter } from "next/navigation";
import { Fragment, useDeferredValue, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import { Barre } from "@/components/ui/Barre";
import { Griglia } from "@/components/ui/Griglia";
import { Drawer } from "@/components/ui/Drawer";
import { SceltaVista } from "@/components/ui/SceltaVista";
import { Numero } from "@/components/ui/Numero";
import { euro } from "@/features/cassa/model";
import { usaApp, usaPermesso } from "@/features/preferenze/Contesto";
import { dataLunga, oggi as oggiAdesso } from "@/lib/date";
import { eliminaRiga, salvaRiga, salvaSaldo } from "../actions";
import { contaCassa, totali, type Opzioni, type Riga, type Valori } from "../model";
import { colonneGriglia } from "../griglia";
import { ImportoForm } from "./ImportoForm";
import { bozzaDa, bozzaNuova, VenditaForm, type Bozza } from "./VenditaForm";

type Azione = { salva: Riga } | { elimina: string };
type Fallita = { chiave: number; errore: string; bozza: Bozza };
type Pannello = { tipo: "riga"; riga: Riga } | { tipo: "carico"; riga: Riga | null } | { tipo: "saldo" };

const SENZA_RETE = "Connessione assente. Riprova.";
const PASSO = 100;

export function DiarioView({ righe, opzioni, mese, oggi, io, saldoPrecedente, admin }: {
  righe: Riga[]; opzioni: Opzioni; mese: string; oggi: string; io: string; saldoPrecedente: number | null; admin: boolean;
}) {
  const router = useRouter();
  const [inCorso, avvia] = useTransition();
  // se il salvataggio fallisce, a fine transizione React torna da solo alle righe del server
  const [viste, ottimista] = useOptimistic(righe, (attuali: Riga[], a: Azione) => {
    if ("elimina" in a) return attuali.filter((r) => r.id !== a.elimina);
    const resto = attuali.filter((r) => r.id !== a.salva.id);
    return (attuali.some((r) => r.id === a.salva.id) ? attuali.map((r) => (r.id === a.salva.id ? a.salva : r)) : [a.salva, ...resto]).sort((x, y) => y.data.localeCompare(x.data));
  });

  const { pref, cambia } = usaApp();
  const puoModificare = usaPermesso("vendite_modifica");
  const operatoreBase = opzioni.operatori.find((o) => o === pref.operatore) ?? opzioni.operatori.find((o) => o.toLowerCase() === io.toLowerCase()) ?? opzioni.operatori[0] ?? io;
  const [modulo, setModulo] = useState({ chiave: 0, bozza: { ...bozzaNuova(oggi, operatoreBase), metodo: pref.pagamento } as Bozza });
  const [fallite, setFallite] = useState<Fallita[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [pannello, setPannello] = useState<Pannello | null>(null);
  const [giorno, setGiorno] = useState("");
  const [operatore, setOperatore] = useState("");
  const [esito, setEsito] = useState("");
  const [cerca, setCerca] = useState("");
  const [quante, setQuante] = useState(PASSO);
  const testo = useDeferredValue(cerca).trim().toLowerCase();
  const progressivo = useRef(0);
  const inizioModulo = useRef<HTMLDivElement>(null);

  // app lasciata aperta da ieri: quando si riprende in mano si aggiorna la data
  useEffect(() => {
    const controlla = () => { if (document.visibilityState === "visible" && oggiAdesso() !== oggi) router.refresh(); };
    document.addEventListener("visibilitychange", controlla);
    return () => document.removeEventListener("visibilitychange", controlla);
  }, [oggi, router]);

  const t = totali(viste, opzioni.tag, saldoPrecedente ?? 0);
  const diOggi = totali(viste.filter((r) => r.data === oggi), opzioni.tag, 0);
  const visibili = viste.filter((r) =>
    (!giorno || r.data === giorno) && (!operatore || r.operatore === operatore) && (!esito || r.esito === esito) &&
    (!testo || [r.cliente, r.cellulare, r.note, r.promo_attiva, r.operatore].some((x) => x?.toLowerCase().includes(testo))));
  const mostrate = visibili.slice(0, quante);
  const giorni = [...new Set(mostrate.map((r) => r.data))];
  const operatori = [...new Set(viste.map((r) => r.operatore))].sort();

  function riempi(bozza: Bozza) {
    setModulo((m) => ({ chiave: m.chiave + 1, bozza }));
    inizioModulo.current?.scrollIntoView({ block: "start" });
  }

  /** Il modulo si libera subito per il cliente dopo; se il salvataggio fallisce la vendita resta recuperabile. */
  function nuova(v: Valori, bozza: Bozza) {
    const chiave = ++progressivo.current;
    setModulo((m) => ({ chiave: m.chiave + 1, bozza: { ...bozzaNuova(oggi, v.operatore), metodo: pref.pagamento } }));
    avvia(async () => {
      if (v.data.startsWith(mese)) ottimista({ salva: { ...v, id: `nuova-${chiave}`, updated_at: "" } });
      const e = await salvaRiga(v, null, bozza.id).catch(() => SENZA_RETE);
      if (e?.startsWith("Questa vendita era già")) setErrore(e);
      else if (e) setFallite((f) => [...f, { chiave, errore: e, bozza }]);
      else avvisa(`Registrata, ${euro(v.importo)}`);
    });
  }

  function salva(v: Valori, riga: Riga | null) {
    setPannello(null);
    setErrore(null);
    const chiave = ++progressivo.current;
    avvia(async () => {
      if (v.data.startsWith(mese)) ottimista({ salva: { ...v, id: riga?.id ?? `nuova-${chiave}`, updated_at: riga?.updated_at ?? "" } });
      setErrore(await salvaRiga(v, riga && { id: riga.id, updated_at: riga.updated_at }).catch(() => SENZA_RETE));
    });
  }

  function elimina(r: Riga) {
    if (!confirm(`Eliminare la riga da ${euro(r.importo)} di ${r.operatore}? Non si può annullare.`)) return;
    setPannello(null);
    setErrore(null);
    avvia(async () => {
      ottimista({ elimina: r.id });
      setErrore(await eliminaRiga(r.id).catch(() => SENZA_RETE));
    });
  }

  return (
    <div className="space-y-4">
      <div ref={inizioModulo} className="pannello p-4">
        <VenditaForm key={modulo.chiave} iniziale={modulo.bozza} opzioni={opzioni} testoSalva="Registra" salva={nuova} />
      </div>

      {fallite.map((f) => (
        <div key={f.chiave} role="alert" className="flex flex-wrap items-center gap-3 bg-errore p-3 text-su">
          <p className="flex-1">Vendita da {f.bozza.importo} € non salvata. {f.errore}</p>
          <button className="min-h-12 rounded-md border border-white px-4 font-semibold" onClick={() => {
            setFallite((x) => x.filter((y) => y.chiave !== f.chiave));
            riempi(f.bozza);
          }}>Riprendi</button>
        </div>
      ))}

      <div className="grid gap-3 lg:grid-cols-3">
        <div className="pannello p-4">
          <p>Saldo credito</p>
          <p className="titolo text-3xl">{saldoPrecedente === null ? "Da impostare" : <Numero valore={t.saldo} tipo="euro" />}</p>
          {saldoPrecedente !== null && <p className="text-sm">A inizio mese {euro(saldoPrecedente)}</p>}
        </div>
        <div className="pannello p-4">
          <p>Oggi</p><p className="titolo text-3xl"><Numero valore={diOggi.venduto} tipo="euro" /></p><p className="text-sm">{diOggi.numero} operazioni</p>
        </div>
        <div className="pannello p-4">
          <p>Questo mese</p><p className="titolo text-3xl"><Numero valore={t.venduto} tipo="euro" /></p>
          <p className="text-sm">{t.numero} operazioni, media {euro(t.numero ? t.venduto / t.numero : 0)}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-linea lg:grid-cols-5">
        {([["Contanti", t.contanti, "euro"], ["POS", t.pos, "euro"], ["Satispay e bonifici", t.altri, "euro"], ["Da 10 €", t.da10, "numero"], ["Da 20 €", t.da20, "numero"]] as const).map(([k, v, tipo]) => (
          <div key={k} className="bg-carta p-3"><dt className="text-sm">{k}</dt><dd className="text-lg font-bold"><Numero valore={v} tipo={tipo} /></dd></div>
        ))}
      </dl>

      <div className="pannello p-4">
        <Barre titolo="Vendite al giorno" scelto={giorno} scegli={(d) => setGiorno(d === giorno ? "" : d)}
          giorni={perGiorno(viste.filter((r) => r.tipo === "VENDITA" && contaCassa(r, opzioni.tag)), mese)} />
        {giorno && <button className="bottone-chiaro mt-3" onClick={() => setGiorno("")}>Mostra tutto il mese</button>}
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <label><span className="etichetta">Mese</span>
          <input className="campo" type="month" defaultValue={mese}
            onChange={(e) => e.target.value && avvia(() => router.push(`/diario?mese=${e.target.value}`, { scroll: false }))} /></label>
        <button className={giorno === oggi ? "bottone" : "bottone-chiaro"} aria-pressed={giorno === oggi} onClick={() => setGiorno(giorno === oggi ? "" : oggi)}>Solo oggi</button>
        <label><span className="etichetta">Operatore</span>
          <select className="campo" value={operatore} onChange={(e) => setOperatore(e.target.value)}>
            <option value="">Tutti</option>{operatori.map((o) => <option key={o}>{o}</option>)}
          </select></label>
        <label><span className="etichetta">Esito</span>
          <select className="campo" value={esito} onChange={(e) => setEsito(e.target.value)}>
            <option value="">Tutti</option><option>OK</option><option>KO</option>
          </select></label>
        <label className="min-w-40 flex-1"><span className="etichetta">Cerca</span>
          <input className="campo" type="search" placeholder="Cliente, cellulare, note" value={cerca} onChange={(e) => setCerca(e.target.value)} /></label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <SceltaVista viste={["elenco", "griglia"]} valore={pref.vistaVendite} scegli={(v) => cambia({ vistaVendite: v })} />
        <button className="bottone-chiaro" onClick={() => setPannello({ tipo: "carico", riga: null })}>Carico credito</button>
        {admin && <button className="bottone-chiaro" onClick={() => setPannello({ tipo: "saldo" })}>Saldo iniziale</button>}
        <a className="bottone-chiaro" href={`/diario/export?mese=${mese}&formato=xlsx`} download>Excel del mese</a>
        <a className="bottone-chiaro" href={`/diario/export?mese=${mese}&formato=csv`} download>CSV del mese</a>
      </div>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <p role="status" className="text-sm">{visibili.length} righe{inCorso ? ", salvataggio in corso" : ""}</p>

      {pref.vistaVendite === "griglia" ? (
        <Griglia nome="vendite" righe={visibili.filter((r) => r.updated_at !== "")} colonne={colonneGriglia(opzioni, puoModificare ? (r, v) => salva({ ...r, ...v }, r) : null)} />
      ) : (<>
      {visibili.length === 0 ? <p className="pannello p-6">Nessuna riga con questi filtri.</p> : (
        <ul className="pannello">
          {giorni.map((g) => (
            <Fragment key={g}>
              <li className="bg-notte px-3 py-2 font-bold text-white first-letter:uppercase">{dataLunga(g)}</li>
              {mostrate.filter((r) => r.data === g).map((r) => {
                const conta = r.tipo === "CARICO" || contaCassa(r, opzioni.tag);
                const inAttesa = r.updated_at === "";
                return (
                  <li key={r.id} className={`${inAttesa ? "entra" : ""} flex items-center gap-2 border-b border-linea px-3 ${conta ? "" : "bg-fondo"}`}>
                    <button className="min-h-16 min-w-0 flex-1 py-2 text-left" disabled={inAttesa || !puoModificare}
                      onClick={() => setPannello(r.tipo === "CARICO" ? { tipo: "carico", riga: r } : { tipo: "riga", riga: r })}>
                      <span className="block truncate font-semibold">{r.tipo === "CARICO" ? "Carico credito" : r.cliente || "Cliente non indicato"}</span>
                      <span className="block truncate text-sm">
                        {[r.operatore, r.tipo === "VENDITA" && r.categoria.toLowerCase(), r.tipo === "VENDITA" && metodo(r), r.cellulare, r.promo_attiva, r.note].filter(Boolean).join(", ")}
                      </span>
                    </button>
                    {r.esito && <span className={`rounded-md px-2 py-0.5 text-sm font-medium text-white ${r.esito === "OK" ? "bg-ok" : "bg-errore"}`}>{r.esito}</span>}
                    {r.tag_id !== null && <span className="rounded-full bg-giallo px-3 py-1 text-sm font-semibold">
                      {opzioni.tag.find((x) => x.id === r.tag_id)?.valore ?? "Tag"}</span>}
                    <strong className={`w-24 text-right text-lg ${conta ? "" : "line-through"}`}>{euro(Math.abs(r.importo))}</strong>
                    {r.tipo === "VENDITA" && <button className="min-h-12 px-2 font-semibold text-azione" disabled={inAttesa}
                      onClick={() => riempi({ ...bozzaDa(r), data: oggi, esito: "" })}>Duplica</button>}
                  </li>
                );
              })}
            </Fragment>
          ))}
        </ul>
      )}
      {mostrate.length < visibili.length &&
        <button className="bottone-chiaro w-full" onClick={() => setQuante(quante + PASSO)}>Mostra altre righe</button>}
      </>)}

      {pannello?.tipo === "riga" && (
        <Drawer titolo="Modifica vendita" chiudi={() => setPannello(null)}>
          <VenditaForm iniziale={bozzaDa(pannello.riga)} opzioni={opzioni} testoSalva="Salva modifica" salva={(v) => salva(v, pannello.riga)} />
          {admin && <button className="mt-4 min-h-12 w-full font-semibold text-errore" onClick={() => elimina(pannello.riga)}>Elimina vendita</button>}
        </Drawer>
      )}
      {pannello?.tipo === "carico" && (
        <Drawer titolo="Carico credito" chiudi={() => setPannello(null)}>
          <ImportoForm titolo="Importo caricato" spiegazione="Il credito acquistato aumenta il saldo. Non entra negli incassi."
            importo={pannello.riga ? -pannello.riga.importo : undefined} data={pannello.riga?.data ?? oggi} note={pannello.riga?.note ?? ""}
            salva={(n, data, note) => salva({ data, operatore: pannello.riga?.operatore ?? operatoreBase, tipo: "CARICO", importo: -n, contanti: 0, pos: 0,
              cliente: null, cellulare: null, promo_attiva: null, proposta_comm: null, esito: null, tag_id: null, categoria: "RICARICA", altro_metodo: null, note }, pannello.riga)} />
          {admin && pannello.riga && <button className="mt-4 min-h-12 w-full font-semibold text-errore"
            onClick={() => pannello.riga && elimina(pannello.riga)}>Elimina carico</button>}
        </Drawer>
      )}
      {pannello?.tipo === "saldo" && (
        <Drawer titolo="Saldo iniziale" chiudi={() => setPannello(null)}>
          <ImportoForm titolo="Saldo a inizio mese" importo={saldoPrecedente ?? undefined}
            spiegazione="Credito disponibile il primo giorno del mese mostrato. Dal mese dopo si riporta da solo."
            salva={(n) => {
              setPannello(null);
              avvia(async () => { setErrore(await salvaSaldo(mese, n).catch(() => SENZA_RETE)); });
            }} />
        </Drawer>
      )}
    </div>
  );
}

const metodo = (r: Riga) =>
  r.contanti && r.pos ? `contanti ${euro(r.contanti)} e POS ${euro(r.pos)}` : r.contanti ? "contanti" : r.pos ? "POS"
    : r.altro_metodo ? r.altro_metodo.toLowerCase() : "non incassata";

/** Un valore per ogni giorno del mese, anche per quelli senza vendite. */
function perGiorno(righe: Riga[], mese: string) {
  const [a, m] = mese.split("-").map(Number);
  const giorni = Array.from({ length: new Date(Date.UTC(a, m, 0)).getUTCDate() }, (_, i) => ({ data: `${mese}-${String(i + 1).padStart(2, "0")}`, tot: 0 }));
  for (const r of righe) giorni[Number(r.data.slice(8)) - 1].tot += r.importo;
  return giorni;
}
