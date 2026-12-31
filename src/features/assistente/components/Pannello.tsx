"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icona } from "@/components/ui/Icona";
import { Tabella } from "@/features/dati/components/Tabella";
import type { Evento, Problema, Proposta } from "../tipi";
import { SchedaProblema, SchedaProposta } from "./Schede";

type Turno = { id: number; domanda: string; parti: Exclude<Evento, { t: "fine" } | { t: "passo" }>[]; passo: string | null; fine: { domanda: string; risposta: string } | null };

const ESEMPI: Record<string, string[]> = {
  "/": ["Cosa devo sistemare oggi?", "Come sta andando il mese rispetto al precedente?", "Cosa serve per la prossima soglia della gara?"],
  "/cassa": ["Perché la cassa non quadra?", "Confronta contanti e POS di questo mese", "Quali giorni hanno avuto differenze?"],
  "/resi": ["Quali resi rischio di dimenticare?", "Qual è il motivo di reso più frequente?", "Prendi in carico i resi aperti da più tempo"],
  "/diario": ["Chi ha venduto di più questa settimana?", "Quanto credito mi serve per i prossimi 7 giorni?", "Quante vendite KO questo mese, e di chi?"],
  "/gare": ["Cosa conviene spingere per salire di soglia?", "Chi sta contribuendo di più?", "Con questo ritmo dove arriviamo?"],
  "/turni": ["Ci sono giorni scoperti questa settimana?", "Proponi i turni della prossima settimana", "Chi ha fatto più ore?"],
};

/** Testo semplice con **grassetto** ed elenchi puntati: niente HTML dall'esterno. */
function Testo({ testo }: { testo: string }) {
  const riga = (r: string) => r.split(/(\*\*[^*]+\*\*)/g).map((x, i) => (x.startsWith("**") && x.endsWith("**") ? <strong key={i}>{x.slice(2, -2)}</strong> : x));
  return <div className="space-y-2">{testo.split(/\n{2,}/).map((b, i) => {
    const righe = b.split("\n");
    return righe.every((r) => /^\s*([-*•]|\d+[.)])\s/.test(r)) ? <ul key={i} className="list-disc space-y-1 pl-5">{righe.map((r, j) => <li key={j}>{riga(r.replace(/^\s*([-*•]|\d+[.)])\s/, ""))}</li>)}</ul>
      : <p key={i} className="whitespace-pre-line">{riga(b.replace(/^#+\s*/gm, ""))}</p>;
  })}</div>;
}

/** Sta accanto alla pagina, senza coprirla: si può continuare a lavorare mentre risponde. */
export function Pannello({ chiudi, iniziale, consumaIniziale }: { chiudi: () => void; iniziale: string | null; consumaIniziale: () => void }) {
  const percorso = usePathname();
  const router = useRouter();
  const [turni, setTurni] = useState<Turno[]>([]);
  const [testo, setTesto] = useState("");
  const [occupato, setOccupato] = useState(false);
  const mappa = useRef<[string, string][]>([]);
  const ferma = useRef<AbortController | null>(null);
  const fondo = useRef<HTMLDivElement>(null);
  const campo = useRef<HTMLTextAreaElement>(null);
  const storia = useRef<{ ruolo: "utente" | "assistente"; testo: string }[]>([]);

  async function invia(domanda: string) {
    if (!domanda.trim() || ferma.current) return;
    const id = Date.now();
    const controllo = new AbortController();
    ferma.current = controllo;
    setTesto(""); setOccupato(true);
    setTurni((t) => [...t, { id, domanda, parti: [], passo: "Ci penso", fine: null }]);
    const aggiorna = (f: (t: Turno) => Turno) => setTurni((tt) => tt.map((t) => (t.id === id ? f(t) : t)));
    const ricevi = (e: Evento) => {
      if (e.t === "passo") aggiorna((t) => ({ ...t, passo: e.testo }));
      else if (e.t === "fine") {
        mappa.current = e.mappa;
        storia.current = [...storia.current, { ruolo: "utente", testo: e.domanda }, { ruolo: "assistente", testo: e.risposta }];
      } else aggiorna((t) => ({ ...t, parti: [...t.parti, e] }));
    };
    try {
      const r = await fetch("/api/assistente", { method: "POST", signal: controllo.signal, headers: { "content-type": "application/json" },
        body: JSON.stringify({ domanda, storia: storia.current, mappa: mappa.current, pagina: percorso }) });
      if (!r.ok || !r.body || !r.headers.get("content-type")?.includes("ndjson")) throw new Error(r.status === 403 ? await r.text() : "Risposta non riuscita. Ricarica la pagina e riprova.");
      const lettore = r.body.pipeThrough(new TextDecoderStream()).getReader();
      let resto = "";
      for (;;) {
        const { value, done } = await lettore.read();
        if (done) break;
        const righe = (resto + value).split("\n");
        resto = righe.pop() ?? "";
        righe.filter(Boolean).forEach((x) => ricevi(JSON.parse(x) as Evento));
      }
    } catch (e) {
      ricevi({ t: "errore", testo: controllo.signal.aborted ? "Interrotto." : e instanceof Error && e.name === "Error" ? e.message : "Connessione assente. Riprova." });
    }
    ferma.current = null;
    aggiorna((t) => ({ ...t, passo: null }));
    setOccupato(false);
  }

  useEffect(() => { fondo.current?.scrollIntoView({ block: "end" }); }, [turni]);
  useEffect(() => {
    if (iniziale) { consumaIniziale(); void invia(iniziale); } else campo.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [iniziale]);
  useEffect(() => () => ferma.current?.abort(), []);

  const ultimo = turni.at(-1);
  return (
    <aside aria-label="Assistente" className="pannello-laterale fixed inset-0 z-50 flex flex-col border-l border-linea bg-carta lg:left-auto lg:w-104 print:hidden">
      <header className="flex items-center gap-2 border-b border-linea px-4 py-2">
        <Icona nome="assistente" className="size-5 text-azione" /><h2 className="titolo flex-1 text-lg">Assistente</h2>
        {turni.length > 0 && <button className="min-h-11 px-3 text-tenue" disabled={occupato} onClick={() => { setTurni([]); storia.current = []; mappa.current = []; }}>Nuova</button>}
        <button className="grid size-11 place-items-center rounded-lg" aria-label="Chiudi assistente" onClick={chiudi}><Icona nome="chiudi" className="size-5" /></button>
      </header>

      <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain p-4" aria-live="polite">
        {turni.length === 0 && (
          <div className="space-y-4">
            <p>Leggo i dati del negozio, cerco le cause e ti preparo le azioni. Quelle partono solo se le confermi.</p>
            <div className="space-y-2">{(ESEMPI[percorso] ?? ESEMPI["/"]).map((x) => <button key={x} className="premi block min-h-12 w-full rounded-lg border border-linea px-4 text-left font-medium" onClick={() => void invia(x)}>{x}</button>)}</div>
          </div>
        )}
        {turni.map((t) => (
          <article key={t.id} className="space-y-3">
            <p className="ml-8 w-fit justify-self-end rounded-lg bg-azione/12 px-4 py-2">{t.domanda}</p>
            {t.parti.map((p, i) => p.t === "testo" ? <Testo key={i} testo={p.testo} />
              : p.t === "errore" ? <p key={i} role="alert" className="text-errore">{p.testo}</p>
                : p.t === "problemi" ? (p.problemi.length ? <ul key={i} className="rounded-xl border border-linea">{p.problemi.map((x: Problema) => <SchedaProblema key={x.id} p={x} chiedi={occupato ? undefined : (q) => void invia(q)} />)}</ul> : null)
                  : p.t === "proposte" ? <div key={i} className="space-y-2">{p.proposte.map((x: Proposta, j) => <SchedaProposta key={j} p={x} />)}</div>
                    : <section key={i} className="space-y-2"><h3 className="font-semibold">{p.titolo}</h3>
                      {p.risultato.righe.length ? <Tabella risultato={{ ...p.risultato, righe: p.risultato.righe.slice(0, 50) }} /> : <p>Nessun risultato.</p>}
                      <form method="post" action="/dati/export" className="flex flex-wrap items-center gap-2"><input type="hidden" name="piano" value={JSON.stringify(p.piano)} />
                        <span className="mr-auto text-sm text-tenue">{p.risultato.totale} righe</span>
                        <button type="button" className="min-h-11 px-2 font-medium text-azione" onClick={() => { sessionStorage.setItem("piano", JSON.stringify(p.piano)); router.push("/dati?da=assistente"); }}>Apri e filtra</button>
                        <button className="min-h-11 px-2 font-medium text-azione" name="formato" value="xlsx">Excel</button></form></section>)}
            {t.passo && <p className="flex items-center gap-2 text-tenue"><span className="size-2 rounded-full bg-azione motion-safe:animate-pulse" />{t.passo}</p>}
          </article>
        ))}
        <div ref={fondo} />
      </div>

      <form className="border-t border-linea p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); void invia(testo); }}>
        <div className="flex items-end gap-2">
          <textarea ref={campo} className="campo max-h-40 min-h-12 resize-none py-3 [field-sizing:content]" rows={1} maxLength={2000} aria-label="Scrivi all'assistente" placeholder={ultimo ? "Continua" : "Descrivi il problema"} value={testo}
            onChange={(e) => setTesto(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void invia(testo); } }} />
          {occupato ? <button type="button" className="bottone-chiaro min-h-12" onClick={() => ferma.current?.abort()}>Ferma</button>
            : <button className="bottone min-h-12 px-3" aria-label="Invia" disabled={!testo.trim()}><Icona nome="invia" className="size-5" /></button>}
        </div>
      </form>
    </aside>
  );
}
