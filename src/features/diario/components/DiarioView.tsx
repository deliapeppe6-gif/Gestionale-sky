"use client";

import { useRouter } from "next/navigation";
import { Fragment, useDeferredValue, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { Drawer } from "@/components/ui/Drawer";
import { euro } from "@/features/cassa/model";
import { dataLunga, oggi as oggiAdesso } from "@/lib/date";
import { eliminaRiga, salvaRiga, salvaSaldo } from "../actions";
import { contaCassa, totali, type Opzioni, type Riga, type Valori } from "../model";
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
    return [a.salva, ...resto].sort((x, y) => y.data.localeCompare(x.data));
  });

  const operatoreBase = opzioni.operatori.find((o) => o.toLowerCase() === io.toLowerCase()) ?? opzioni.operatori[0] ?? io;
  const [modulo, setModulo] = useState({ chiave: 0, bozza: bozzaNuova(oggi, operatoreBase) });
  const [fallite, setFallite] = useState<Fallita[]>([]);
  const [errore, setErrore] = useState<string | null>(null);
  const [pannello, setPannello] = useState<Pannello | null>(null);
  const [soloOggi, setSoloOggi] = useState(false);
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
    (!soloOggi || r.data === oggi) && (!operatore || r.operatore === operatore) && (!esito || r.esito === esito) &&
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
    setModulo((m) => ({ chiave: m.chiave + 1, bozza: bozzaNuova(oggi, v.operatore) }));
    avvia(async () => {
      if (v.data.startsWith(mese)) ottimista({ salva: { ...v, id: `nuova-${chiave}`, updated_at: "" } });
      const e = await salvaRiga(v, null, bozza.id).catch(() => SENZA_RETE);
      if (e?.startsWith("Questa vendita era già")) setErrore(e);
      else if (e) setFallite((f) => [...f, { chiave, errore: e, bozza }]);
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
      <div ref={inizioModulo} className="border-t-8 border-azione bg-white p-4">
        <VenditaForm key={modulo.chiave} iniziale={modulo.bozza} opzioni={opzioni} testoSalva="Registra" salva={nuova} />
      </div>

      {fallite.map((f) => (
        <div key={f.chiave} role="alert" className="flex flex-wrap items-center gap-3 bg-errore p-3 text-white">
          <p className="flex-1">Vendita da {f.bozza.importo} € non salvata. {f.errore}</p>
          <button className="min-h-12 rounded-md border border-white px-4 font-semibold" onClick={() => {
            setFallite((x) => x.filter((y) => y.chiave !== f.chiave));
            riempi(f.bozza);
          }}>Riprendi</button>
        </div>
      ))}

      <dl className="grid grid-cols-2 gap-px bg-linea lg:grid-cols-4">
        {([
          ["Oggi", `${diOggi.numero}, per ${euro(diOggi.venduto)}`], ["Mese", `${t.numero}, per ${euro(t.venduto)}`],
          ["Contanti del mese", euro(t.contanti)], ["POS del mese", euro(t.pos)],
          ["Satispay e bonifici", euro(t.altri)], ["Media a vendita", euro(t.numero ? t.venduto / t.numero : 0)],
          ["Da 10 €", String(t.da10)], ["Da 20 €", String(t.da20)],
          ["Saldo mese precedente", saldoPrecedente === null ? "Da impostare" : euro(saldoPrecedente)],
          ["Saldo attuale", saldoPrecedente === null ? "Da impostare" : euro(t.saldo)],
        ] as const).map(([k, v]) => (
          <div key={k} className="bg-white p-3"><dt className="text-sm">{k}</dt><dd className="text-lg font-bold">{v}</dd></div>
        ))}
      </dl>

      <Grafico righe={viste.filter((r) => r.tipo === "VENDITA" && contaCassa(r, opzioni.tag))} mese={mese} />

      <div className="flex flex-wrap items-end gap-3">
        <label><span className="etichetta">Mese</span>
          <input className="campo" type="month" defaultValue={mese}
            onChange={(e) => e.target.value && avvia(() => router.push(`/diario?mese=${e.target.value}`, { scroll: false }))} /></label>
        <button className={soloOggi ? "bottone" : "bottone-chiaro"} aria-pressed={soloOggi} onClick={() => setSoloOggi(!soloOggi)}>Solo oggi</button>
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
      <div className="flex flex-wrap gap-2">
        <button className="bottone-chiaro" onClick={() => setPannello({ tipo: "carico", riga: null })}>Carico credito</button>
        {admin && <button className="bottone-chiaro" onClick={() => setPannello({ tipo: "saldo" })}>Saldo iniziale</button>}
        <a className="bottone-chiaro" href={`/diario/export?mese=${mese}&formato=xlsx`} download>Excel del mese</a>
        <a className="bottone-chiaro" href={`/diario/export?mese=${mese}&formato=csv`} download>CSV del mese</a>
      </div>

      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <p role="status" className="text-sm">{visibili.length} righe{inCorso ? ", salvataggio in corso" : ""}</p>

      {visibili.length === 0 ? <p className="bg-white p-6">Nessuna riga con questi filtri.</p> : (
        <ul className="border border-linea bg-white">
          {giorni.map((g) => (
            <Fragment key={g}>
              <li className="bg-inchiostro px-3 py-2 font-bold text-white first-letter:uppercase">{dataLunga(g)}</li>
              {mostrate.filter((r) => r.data === g).map((r) => {
                const conta = r.tipo === "CARICO" || contaCassa(r, opzioni.tag);
                const inAttesa = r.updated_at === "";
                return (
                  <li key={r.id} className={`flex items-center gap-2 border-b border-linea px-3 ${conta ? "" : "bg-fondo"}`}>
                    <button className="min-h-16 min-w-0 flex-1 py-2 text-left" disabled={inAttesa}
                      onClick={() => setPannello(r.tipo === "CARICO" ? { tipo: "carico", riga: r } : { tipo: "riga", riga: r })}>
                      <span className="block truncate font-semibold">{r.tipo === "CARICO" ? "Carico credito" : r.cliente || "Cliente non indicato"}</span>
                      <span className="block truncate text-sm">
                        {[r.operatore, r.tipo === "VENDITA" && r.categoria.toLowerCase(), r.tipo === "VENDITA" && metodo(r), r.cellulare, r.promo_attiva, r.note].filter(Boolean).join(", ")}
                      </span>
                    </button>
                    {r.esito && <span className={`rounded px-2 py-1 text-sm font-semibold text-white ${r.esito === "OK" ? "bg-ok" : "bg-errore"}`}>{r.esito}</span>}
                    {r.tag_id !== null && <span className="rounded bg-giallo px-2 py-1 text-sm font-semibold">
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

function Grafico({ righe, mese }: { righe: Riga[]; mese: string }) {
  const [a, m] = mese.split("-").map(Number);
  const giorni = Array.from({ length: new Date(Date.UTC(a, m, 0)).getUTCDate() }, (_, i) => {
    const data = `${mese}-${String(i + 1).padStart(2, "0")}`;
    return { data, tot: righe.reduce((s, r) => (r.data === data ? s + r.importo : s), 0) };
  });
  const massimo = Math.max(...giorni.map((g) => g.tot));
  if (!massimo) return null;
  const migliore = giorni.find((g) => g.tot === massimo);
  return (
    <figure className="bg-white p-4">
      <figcaption className="mb-3 font-bold">Vendite al giorno{migliore && `, massimo ${euro(massimo)} il ${Number(migliore.data.slice(8))}`}</figcaption>
      <div className="flex h-28 items-end gap-0.5" aria-hidden>
        {giorni.map((g) => (
          <div key={g.data} className="flex h-full flex-1 flex-col justify-end text-center">
            <div className="bg-azione" style={{ height: `${(g.tot / massimo) * 80}%` }} />
            <span className="h-4 text-[10px]">{Number(g.data.slice(8)) % 5 === 0 || g.data.endsWith("-01") ? Number(g.data.slice(8)) : ""}</span>
          </div>
        ))}
      </div>
    </figure>
  );
}
