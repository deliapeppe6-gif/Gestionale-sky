"use client";

import { useRouter } from "next/navigation";
import { useDeferredValue, useEffect, useOptimistic, useRef, useState, useTransition } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import { Barre } from "@/components/ui/Barre";
import { Filtri } from "@/components/ui/Filtri";
import { Griglia } from "@/components/ui/Griglia";
import { Icona } from "@/components/ui/Icona";
import { BottoneMenu, type VoceAzione } from "@/components/ui/Menu";
import { Riga as RigaGesti } from "@/components/ui/Riga";
import { Vuoto } from "@/components/ui/Vuoto";
import { Drawer } from "@/components/ui/Drawer";
import { SceltaVista } from "@/components/ui/SceltaVista";
import { Numero } from "@/components/ui/Numero";
import { euro } from "@/features/cassa/model";
import { usaApp, usaPermesso } from "@/features/preferenze/Contesto";
import { dataLunga, nomeMese, oggi as oggiAdesso } from "@/lib/date";
import { apriDa, useScivola } from "@/lib/movimento";
import { eliminaRiga, salvaRiga, salvaSaldo } from "../actions";
import { contaCassa, totali, type Opzioni, type Riga, type Valori } from "../model";
import { colonneGriglia } from "../griglia";
import { inviaVendita, SENZA_RETE, togliSospesa, useSospese } from "../sospese";
import { ImportoForm } from "./ImportoForm";
import { bozzaDa, bozzaNuova, VenditaForm, type Bozza } from "./VenditaForm";

type Azione = { salva: Riga } | { elimina: string };
type Pannello = { tipo: "riga"; riga: Riga } | { tipo: "carico"; riga: Riga | null } | { tipo: "saldo" };

const PASSO = 100;

export function DiarioView({ righe, opzioni, mese, oggi, io, saldoPrecedente, admin, prova }: {
  righe: Riga[]; opzioni: Opzioni; mese: string; oggi: string; io: string; saldoPrecedente: number | null; admin: boolean; prova: boolean;
}) {
  const router = useRouter();
  const [inCorso, avvia] = useTransition();
  // se il salvataggio fallisce, a fine transizione React torna da solo alle righe del server
  const [salvate, ottimista] = useOptimistic(righe, (attuali: Riga[], a: Azione) => {
    if ("elimina" in a) return attuali.filter((r) => r.id !== a.elimina);
    const resto = attuali.filter((r) => r.id !== a.salva.id);
    return (attuali.some((r) => r.id === a.salva.id) ? attuali.map((r) => (r.id === a.salva.id ? a.salva : r)) : [a.salva, ...resto]).sort((x, y) => y.data.localeCompare(x.data));
  });

  const { pref, cambia } = usaApp();
  const puoModificare = usaPermesso("vendite_modifica");
  const operatoreBase = opzioni.operatori.find((o) => o === pref.operatore) ?? opzioni.operatori.find((o) => o.toLowerCase() === io.toLowerCase()) ?? opzioni.operatori[0] ?? io;
  const [modulo, setModulo] = useState({ chiave: 0, bozza: { ...bozzaNuova(oggi, operatoreBase), metodo: pref.pagamento } as Bozza });
  const [errore, setErrore] = useState<string | null>(null);
  const [pannello, setPannello] = useState<Pannello | null>(null);
  const [giorno, setGiorno] = useState("");
  const [operatore, setOperatore] = useState("");
  const [esito, setEsito] = useState("");
  const [cerca, setCerca] = useState("");
  const [quante, setQuante] = useState(PASSO);
  const testo = useDeferredValue(cerca).trim().toLowerCase();
  const bozzaCarico = useRef("carico-in-corso");
  const [fatta, setFatta] = useState<Valori | null>(null);
  const elenco = useRef<HTMLDivElement>(null);
  useScivola(elenco);
  const inizioModulo = useRef<HTMLDivElement>(null);

  // app lasciata aperta da ieri: quando si riprende in mano si aggiorna la data
  useEffect(() => {
    const controlla = () => { if (document.visibilityState === "visible" && oggiAdesso() !== oggi) router.refresh(); };
    document.addEventListener("visibilitychange", controlla);
    return () => document.removeEventListener("visibilitychange", controlla);
  }, [oggi, router]);

  // le vendite in attesa di rete restano in elenco e nei totali: per il cliente sono fatte
  const sospese = useSospese();
  const viste = [...sospese.filter((x) => x.valori.data.startsWith(mese) && !salvate.some((y) => y.id === x.bozza.id)).map((x): Riga => ({ ...x.valori, id: x.bozza.id, updated_at: "" })), ...salvate]
    .sort((x, y) => y.data.localeCompare(x.data));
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

  /** Il modulo si libera subito per il cliente dopo; se la rete manca la vendita resta in attesa e riparte da sola. */
  function nuova(v: Valori, bozza: Bozza) {
    setModulo((m) => ({ chiave: m.chiave + 1, bozza: { ...bozzaNuova(oggi, v.operatore), metodo: pref.pagamento } }));
    if (!pref.guida.includes("vendita")) cambia({ guida: [...pref.guida, "vendita"] });
    if (prova) { setFatta(v); return; }
    avvia(async () => {
      if (v.data.startsWith(mese)) ottimista({ salva: { ...v, id: bozza.id, updated_at: "" } });
      if (!(await inviaVendita(v, bozza))) return;
      if (admin) avvisa(`Registrata, ${euro(v.importo)}`, () => avvia(async () => { ottimista({ elimina: bozza.id }); setErrore(await eliminaRiga(bozza.id).catch(() => SENZA_RETE)); }));
      else avvisa(`Registrata, ${euro(v.importo)}`);
    });
  }

  function salva(v: Valori, riga: Riga | null) {
    setPannello(null);
    setErrore(null);
    avvia(async () => {
      if (v.data.startsWith(mese)) ottimista({ salva: { ...v, id: riga?.id ?? bozzaCarico.current, updated_at: riga?.updated_at ?? "" } });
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

  /** KO invece di eliminare: la riga resta visibile e si può tornare indietro. */
  const segna = (x: Riga, nuovo: Riga["esito"]) => {
    const { id, updated_at, ...valori } = x;
    avvia(async () => {
      ottimista({ salva: { ...x, esito: nuovo } });
      const e = await salvaRiga({ ...valori, esito: nuovo }, { id, updated_at }).catch(() => SENZA_RETE);
      setErrore(e);
      if (!e) avvisa(nuovo === "KO" ? "Segnata KO: non conta più nei totali" : "Vendita di nuovo valida");
    });
  };
  const apriRiga = (x: Riga, da: Element | null) => apriDa(da, () => setPannello(x.tipo === "CARICO" ? { tipo: "carico", riga: x } : { tipo: "riga", riga: x }));
  const azioni = (x: Riga): VoceAzione[] => {
    if (x.updated_at === "") return sospese.some((y) => y.bozza.id === x.id) ? [{ testo: "Riprendi", icona: "su", fai: () => { const y = sospese.find((z) => z.bozza.id === x.id); if (y) { togliSospesa(x.id); riempi({ ...y.bozza }); } } }] : [];
    if (x.tipo === "CARICO") return [];
    return [{ testo: "Ripeti", icona: "copia", fai: () => riempi({ ...bozzaDa(x), data: oggi, esito: "" }) },
      ...(puoModificare ? [x.esito === "KO" ? { testo: "Valida", icona: "ok", fai: () => segna(x, null) } as VoceAzione : { testo: "Segna KO", icona: "chiudi", pericolo: true, fai: () => segna(x, "KO") } as VoceAzione] : [])];
  };
  const inPiu = (x: Riga): VoceAzione[] => [...azioni(x), ...(x.updated_at && puoModificare ? [{ testo: "Modifica", fai: () => apriRiga(x, null) }] : []),
    ...(x.updated_at && admin ? [{ testo: "Elimina", icona: "cancella", pericolo: true, fai: () => elimina(x) } as VoceAzione] : [])];
  const attivi = [giorno, operatore, esito].filter(Boolean).length;
  const ultime = viste.filter((x) => x.data === oggi && x.tipo === "VENDITA").slice(0, 5);

  if (prova) return (
    <div className="mx-auto max-w-xl space-y-4">
      <p className="rounded-xl bg-giallo px-4 py-3 font-medium">Questa è una prova: non viene salvato niente.</p>
      {fatta ? (
        <Vuoto icona="ok" titolo={`Fatto, ${euro(fatta.importo)}`} testo="Una vendita vera funziona così. Nell'elenco puoi scorrere una riga verso sinistra per ripeterla o segnarla KO, e tenerla premuta per tutte le azioni.">
          <button className="bottone" onClick={() => router.push("/diario")}>Inizia davvero</button><button className="bottone-chiaro" onClick={() => setFatta(null)}>Riprova</button></Vuoto>
      ) : <div className="pannello p-5"><VenditaForm key={modulo.chiave} iniziale={modulo.bozza} opzioni={opzioni} testoSalva="Registra" salva={nuova} guida /></div>}
    </div>
  );

  return (
    <div className="@container space-y-6">
      <div className="grid items-start gap-4 @3xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div ref={inizioModulo} className="pannello scroll-mt-4 p-5">
          <VenditaForm key={modulo.chiave} iniziale={modulo.bozza} opzioni={opzioni} testoSalva="Registra" salva={nuova} guida={!pref.guida.includes("vendita") && !pref.guida.includes("chiusa")} />
        </div>
        <aside className="pannello" aria-label="Oggi">
          <div className="p-5 pb-3"><p className="text-tenue">Oggi</p><p className="titolo text-3xl"><Numero valore={diOggi.venduto} tipo="euro" /></p>
            <p className="text-sm">{diOggi.numero} {diOggi.numero === 1 ? "operazione" : "operazioni"}</p></div>
          {ultime.length > 0 && <ul className="hidden border-t border-linea px-5 py-2 @3xl:block">{ultime.map((x) => (
            <li key={x.id} className={`flex justify-between gap-3 py-1.5 text-sm ${x.updated_at === "" ? "entra" : ""}`}><span className="truncate">{x.cliente || x.operatore}</span><span className={contaCassa(x, opzioni.tag) ? "font-medium" : "line-through"}>{euro(x.importo)}</span></li>))}</ul>}
          <p className="flex justify-between gap-3 border-t border-linea px-5 py-3 text-sm"><span className="text-tenue">Credito ricariche</span><strong className="font-semibold">{saldoPrecedente === null ? "Da impostare" : <Numero valore={t.saldo} tipo="euro" />}</strong></p>
        </aside>
      </div>

      <section className="space-y-3">
        <h2 className="titolo text-xl first-letter:uppercase">{nomeMese(mese)}</h2>
        <Filtri cerca={cerca} scrivi={setCerca} suggerimento="Cliente, cellulare, note" attivi={attivi} togli={() => { setGiorno(""); setOperatore(""); setEsito(""); }}
          destra={<><SceltaVista viste={["elenco", "griglia"]} valore={pref.vistaVendite} scegli={(v) => cambia({ vistaVendite: v })} />
            <BottoneMenu voci={[{ testo: "Carico credito", icona: "su", fai: () => setPannello({ tipo: "carico", riga: null }) }, ...(admin ? [{ testo: "Saldo iniziale", fai: () => setPannello({ tipo: "saldo" }) }] : []),
              { testo: "Esporta in Excel", fai: () => location.assign(`/diario/export?mese=${mese}&formato=xlsx`) }, { testo: "Esporta in CSV", fai: () => location.assign(`/diario/export?mese=${mese}&formato=csv`) }]} /></>}>
          <label><span className="etichetta">Mese</span>
            <input className="campo" type="month" defaultValue={mese} onChange={(e) => e.target.value && avvia(() => router.push(`/diario?mese=${e.target.value}`, { scroll: false }))} /></label>
          <button className={giorno === oggi ? "bottone" : "bottone-chiaro"} aria-pressed={giorno === oggi} onClick={() => setGiorno(giorno === oggi ? "" : oggi)}>Solo oggi</button>
          <label><span className="etichetta">Operatore</span>
            <select className="campo" value={operatore} onChange={(e) => setOperatore(e.target.value)}><option value="">Tutti</option>{operatori.map((o) => <option key={o}>{o}</option>)}</select></label>
          <label><span className="etichetta">Esito</span>
            <select className="campo" value={esito} onChange={(e) => setEsito(e.target.value)}><option value="">Tutti</option><option>OK</option><option>KO</option></select></label>
        </Filtri>

        <details className="pannello group">
          <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 px-4 [&::-webkit-details-marker]:hidden">
            <span><strong className="font-semibold"><Numero valore={t.venduto} tipo="euro" /></strong> <span className="text-tenue">in {t.numero} operazioni</span></span>
            <span className="flex items-center gap-1 font-medium text-azione">Andamento<Icona nome="giu" className="size-5 transition-transform group-open:rotate-180" /></span></summary>
          <div className="space-y-4 border-t border-linea p-4">
            <dl className="grid grid-cols-2 gap-x-6 gap-y-2 sm:grid-cols-3">
              {([["Contanti", t.contanti, "euro"], ["POS", t.pos, "euro"], ["Satispay e bonifici", t.altri, "euro"], ["Media", t.numero ? t.venduto / t.numero : 0, "euro"], ["Da 10 €", t.da10, "numero"], ["Da 20 €", t.da20, "numero"]] as const).map(([k, v, tipo]) => (
                <div key={k} className="flex justify-between gap-2"><dt className="text-tenue">{k}</dt><dd className="font-semibold"><Numero valore={v} tipo={tipo} /></dd></div>))}
            </dl>
            <Barre titolo="Vendite al giorno" scelto={giorno} scegli={(d) => setGiorno(d === giorno ? "" : d)}
              giorni={perGiorno(viste.filter((x) => x.tipo === "VENDITA" && contaCassa(x, opzioni.tag)), mese)} />
          </div>
        </details>

        {errore && <p role="alert" className="text-errore">{errore}</p>}
        <p role="status" className="sr-only">{visibili.length} righe{inCorso ? ", salvataggio in corso" : ""}</p>

        {pref.vistaVendite === "griglia" ? (
          <Griglia nome="vendite" righe={visibili.filter((x) => x.updated_at !== "")} colonne={colonneGriglia(opzioni, puoModificare ? (x, v) => salva({ ...x, ...v }, x) : null)} />
        ) : visibili.length === 0 ? (attivi || testo
          ? <Vuoto icona="cerca" titolo="Niente con questi filtri"><button className="bottone-chiaro" onClick={() => { setGiorno(""); setOperatore(""); setEsito(""); setCerca(""); }}>Mostra tutto</button></Vuoto>
          : <Vuoto icona="diario" titolo="Ancora nessuna vendita" testo="Tocca un importo qui sopra e poi Registra: compare qui." />)
          : (
          <div ref={elenco} className="space-y-5">
            {giorni.map((g) => {
              const mie = mostrate.filter((x) => x.data === g);
              return (
                <section key={g} aria-label={dataLunga(g)}>
                  <h3 className="flex items-baseline justify-between gap-3 px-1 pb-1.5"><span className="font-semibold first-letter:uppercase">{g === oggi ? "Oggi" : dataLunga(g)}</span>
                    <span className="text-sm text-tenue">{euro(totali(viste.filter((x) => x.data === g), opzioni.tag, 0).venduto)}</span></h3>
                  <ul className="pannello divide-y divide-linea">{mie.map((x) => {
                    const conta = x.tipo === "CARICO" || contaCassa(x, opzioni.tag);
                    const attesa = sospese.some((y) => y.bozza.id === x.id);
                    return (
                      <RigaGesti key={x.id} id={x.id} azioni={azioni(x)} menu={inPiu(x)} className={x.updated_at === "" ? "entra" : ""}>
                        <button className="min-h-16 min-w-0 flex-1 py-2 text-left" disabled={x.updated_at === "" || !puoModificare} onClick={(e) => apriRiga(x, e.currentTarget.closest("li"))}>
                          <span className="block truncate font-medium">{x.tipo === "CARICO" ? "Carico credito" : x.cliente || maiuscola(x.categoria)}</span>
                          <span className="block truncate text-sm text-tenue">{[x.operatore, x.tipo === "VENDITA" && x.cliente && x.categoria.toLowerCase(), x.tipo === "VENDITA" && metodo(x), x.cellulare, x.promo_attiva, x.note].filter(Boolean).join(", ")}</span>
                        </button>
                        {attesa && <span className="rounded-md bg-giallo px-2 py-0.5 text-sm font-medium">In attesa</span>}
                        {x.esito && <span className={`rounded-md px-2 py-0.5 text-sm font-medium ${x.esito === "OK" ? "bg-ok/20" : "bg-errore/20"}`}>{x.esito}</span>}
                        {x.tag_id !== null && <span className="hidden rounded-md bg-giallo px-2 py-0.5 text-sm font-medium sm:inline">{maiuscola(opzioni.tag.find((y) => y.id === x.tag_id)?.valore ?? "Tag")}</span>}
                        <strong className={`w-24 text-right text-lg font-semibold ${conta ? "" : "text-tenue line-through"}`}>{euro(Math.abs(x.importo))}</strong>
                        {inPiu(x).length > 0 ? <BottoneMenu solaIcona testo="Azioni sulla riga" voci={inPiu(x)} /> : <span className="w-11" />}
                      </RigaGesti>
                    );
                  })}</ul>
                </section>
              );
            })}
            {mostrate.length < visibili.length && <button className="bottone-chiaro w-full" onClick={() => setQuante(quante + PASSO)}>Mostra altre righe</button>}
          </div>
        )}
      </section>

      {pannello?.tipo === "riga" && (
        <Drawer titolo="Modifica vendita" chiudi={() => setPannello(null)}>
          <VenditaForm iniziale={bozzaDa(pannello.riga)} opzioni={opzioni} testoSalva="Salva" completo salva={(v) => salva(v, pannello.riga)} />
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

const maiuscola = (x: string) => x.charAt(0).toUpperCase() + x.slice(1).toLowerCase();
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
