"use client";

import { useState } from "react";
import { Icona } from "@/components/ui/Icona";
import { avvisa } from "@/components/ui/Avvisi";
import { MENU } from "@/config/menu";
import { usaApp } from "@/features/preferenze/Contesto";
import { BASE, TINTE, WIDGET } from "@/features/preferenze/model";
import { esci } from "@/app/login/actions";
import { useAzione } from "@/lib/useAzione";
import { cambiaPassword, esciOvunque } from "../actions";
import { Gruppo, Interruttore, Scelta, Segmenti, Voce } from "./Campi";

const CAMPIONE: Record<keyof typeof TINTE, string> = { blu: "#2f64a8", verde: "#2f6f5e", prugna: "#76527f", terra: "#8d5a3c", grafite: "#46525f" };

export function Aspetto() {
  const { pref, cambia } = usaApp();
  return (
    <>
      <Gruppo titolo="Aspetto" testo="Vale solo per te, su ogni dispositivo dove entri.">
        <Segmenti nome="Tema" testo="Automatico segue l'aspetto dell'iPad" valore={pref.tema} scegli={(tema) => cambia({ tema })} voci={[{ valore: "auto", testo: "Automatico" }, { valore: "chiaro", testo: "Chiaro" }, { valore: "scuro", testo: "Scuro" }]} />
        <Voce nome="Colore dei comandi">
          <div role="group" aria-label="Colore dei comandi" className="flex gap-1">{(Object.keys(TINTE) as (keyof typeof TINTE)[]).map((k) => (
            <button key={k} aria-label={TINTE[k]} aria-pressed={pref.tinta === k} onClick={() => cambia({ tinta: k })} className="grid size-11 place-items-center">
              <span className={`size-8 rounded-full ${pref.tinta === k ? "ring-2 ring-inchiostro ring-offset-2 ring-offset-carta" : ""}`} style={{ background: CAMPIONE[k] }} /></button>))}</div>
        </Voce>
        <Segmenti nome="Dimensione del testo" valore={pref.testo} scegli={(testo) => cambia({ testo })} voci={[{ valore: "normale", testo: "Normale" }, { valore: "grande", testo: "Grande" }]} />
        <Segmenti nome="Spazio fra le righe" testo="Compatto mostra più dati insieme" valore={pref.densita} scegli={(densita) => cambia({ densita })} voci={[{ valore: "comoda", testo: "Comodo" }, { valore: "compatta", testo: "Compatto" }]} />
        <Interruttore nome="Animazioni" testo="Spente, le schermate cambiano senza movimento" acceso={pref.movimento} cambia={(movimento) => cambia({ movimento })} />
      </Gruppo>
      <button className="min-h-11 font-medium text-azione" onClick={() => { const prima = pref; cambia({ tema: BASE.tema, tinta: BASE.tinta, testo: BASE.testo, densita: BASE.densita, movimento: true }); avvisa("Aspetto riportato all'inizio", () => cambia(prima)); }}>Torna all&apos;aspetto iniziale</button>
    </>
  );
}

export function Navigazione() {
  const { pref, cambia } = usaApp();
  const pagine = MENU.map((m) => ({ valore: m.href, testo: m.titolo }));
  const sposta = (i: number, d: number) => { const w = [...pref.widget]; [w[i], w[i + d]] = [w[i + d], w[i]]; cambia({ widget: w }); };
  return (
    <>
      <Gruppo titolo="Navigazione">
        <Scelta nome="Pagina iniziale" testo="Quella che si apre dall'icona sulla Home" valore={pref.iniziale} scegli={(iniziale) => cambia({ iniziale })} voci={pagine} />
        {pref.barra.map((h, i) => (
          <Scelta key={i} nome={`Pulsante ${i + 1} della barra in basso`} testo={i === 0 ? "La barra compare quando lo schermo è diviso o piccolo" : undefined} valore={h} voci={pagine}
            scegli={(nuova) => cambia({ barra: pref.barra.map((x, j) => (j === i ? nuova : x === nuova ? h : x)) })} />
        ))}
      </Gruppo>
      <Gruppo titolo="Riquadri della Dashboard" testo="Scegli cosa vedere e in che ordine.">
        {pref.widget.map((w, i) => (
          <div key={w.id} className="flex items-center">
            <div className="flex-1"><Interruttore nome={WIDGET[w.id]} acceso={w.visibile} cambia={(v) => cambia({ widget: pref.widget.map((x) => (x.id === w.id ? { ...x, visibile: v } : x)) })} /></div>
            <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === 0} aria-label={`Sposta su ${WIDGET[w.id]}`} onClick={() => sposta(i, -1)}><Icona nome="su" className="size-5" /></button>
            <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === pref.widget.length - 1} aria-label={`Sposta giù ${WIDGET[w.id]}`} onClick={() => sposta(i, 1)}><Icona nome="giu" className="size-5" /></button>
          </div>
        ))}
      </Gruppo>
    </>
  );
}

export function Lavoro({ operatori }: { operatori: string[] }) {
  const { pref, cambia } = usaApp();
  return (
    <Gruppo titolo="Il tuo modo di lavorare" testo="Valori già pronti quando apri una scheda nuova.">
      <Scelta nome="Operatore proposto" testo="Nelle nuove vendite" valore={pref.operatore} scegli={(operatore) => cambia({ operatore })} voci={[{ valore: "", testo: "Il mio nome" }, ...operatori.map((o) => ({ valore: o, testo: o }))]} />
      <Segmenti nome="Pagamento proposto" valore={pref.pagamento} scegli={(pagamento) => cambia({ pagamento })} voci={[{ valore: "CONTANTI", testo: "Contanti" }, { valore: "POS", testo: "POS" }]} />
      <Segmenti nome="Vista delle vendite" valore={pref.vistaVendite} scegli={(vistaVendite) => cambia({ vistaVendite })} voci={[{ valore: "elenco", testo: "Elenco" }, { valore: "griglia", testo: "Griglia" }]} />
      <Segmenti nome="Vista dei resi" valore={pref.vistaResi} scegli={(vistaResi) => cambia({ vistaResi })} voci={[{ valore: "elenco", testo: "Elenco" }, { valore: "griglia", testo: "Griglia" }, { valore: "bacheca", testo: "Bacheca" }]} />
    </Gruppo>
  );
}

export function Account() {
  const { utente, cambia } = usaApp();
  const [attuale, setAttuale] = useState("");
  const [nuova, setNuova] = useState("");
  const { inCorso, errore, esegui } = useAzione();
  return (
    <>
      <Gruppo titolo="Account">
        <Voce nome={utente.nome} testo={utente.ruolo === "admin" ? "Admin: gestisce tutto il negozio" : "Staff: per cambiare nome o ruolo chiedi a un admin"}><form action={esci}><button className="bottone-chiaro">Esci</button></form></Voce>
        <Voce nome="Primi passi" testo="La guida breve per chi inizia, con una vendita di prova"><button className="bottone-chiaro" onClick={() => { cambia({ guida: [] }); avvisa("La trovi nella Dashboard"); }}>Rivedi</button></Voce>
        <Voce nome="Tutti i dispositivi" testo="Chiude ogni accesso aperto, anche questo. Utile se perdi l'iPad."><button className="bottone-chiaro" onClick={() => confirm("Uscire da tutti i dispositivi? Dovrai rifare l'accesso anche qui.") && void esciOvunque()}>Esci ovunque</button></Voce>
      </Gruppo>
      <Gruppo titolo="Cambia password">
        <form className="space-y-3 p-4" onSubmit={(e) => { e.preventDefault(); esegui(() => cambiaPassword(attuale, nuova), undefined, () => { setAttuale(""); setNuova(""); }, "Password cambiata"); }}>
          <label className="block max-w-sm"><span className="etichetta">Password attuale</span><input className="campo" type="password" autoComplete="current-password" required value={attuale} onChange={(e) => setAttuale(e.target.value)} /></label>
          <label className="block max-w-sm"><span className="etichetta">Nuova password, almeno 10 caratteri</span><input className="campo" type="password" autoComplete="new-password" required minLength={10} value={nuova} onChange={(e) => setNuova(e.target.value)} /></label>
          {errore && <p role="alert" className="text-errore">{errore}</p>}<button className="bottone" disabled={inCorso}>Cambia password</button>
        </form>
      </Gruppo>
    </>
  );
}
