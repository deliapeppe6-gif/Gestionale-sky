"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { Vuoto } from "@/components/ui/Vuoto";
import { Drawer } from "@/components/ui/Drawer";
import { leggi } from "@/features/dati/actions";
import { pianoVuoto, type Filtro, type Piano } from "@/features/dati/catalogo";
import type { Risultato } from "@/features/dati/esegui";
import { schedaCliente, type Scheda } from "../actions";
import { ClienteScheda } from "./ClienteScheda";

type Vista = "tutti" | "privati" | "aziende" | "piva" | "doppi";
const FILTRI: Record<Vista, Filtro[]> = {
  tutti: [],
  privati: [{ col: "tipo", op: "uguale", val: "PRIVATO" }],
  aziende: [{ col: "tipo", op: "uguale", val: "AZIENDA" }],
  piva: [{ col: "partita_iva", op: "presente", val: "" }, { col: "cod_fiscale", op: "vuoto", val: "" }],
  doppi: [{ col: "duplicato", op: "uguale", val: "true" }],
};

export function ClientiView({ primi, admin, apri: daAprire, nuovo }: { primi: Risultato; admin: boolean; apri: string | null; nuovo: boolean }) {
  const [vista, setVista] = useState<Vista>("tutti");
  const [cerca, setCerca] = useState("");
  const [r, setR] = useState(primi);
  const [errore, setErrore] = useState<string | null>(null);
  const [aperta, setAperta] = useState<{ scheda: Scheda | null } | "attesa" | null>(nuovo ? { scheda: null } : null);
  const richiesta = useRef(0);
  const avviato = useRef(false);

  const carica = useCallback(async (da: number, gia: Risultato["righe"]) => {
    const mia = ++richiesta.current;
    const testo = cerca.trim();
    const piano: Piano = { ...pianoVuoto("clienti"), limite: 60,
      filtri: [...FILTRI[vista], ...(testo ? [{ col: "*", op: "contiene", val: testo } as Filtro] : [])] };
    const x = await leggi(piano, da).catch(() => null);
    if (mia !== richiesta.current) return;
    setErrore(x ? null : "Lettura non riuscita. Controlla la connessione.");
    if (x) setR({ ...x, righe: [...gia, ...x.righe] });
  }, [cerca, vista]);

  useEffect(() => {
    if (!avviato.current) { avviato.current = true; return; } // la prima pagina arriva già dal server
    const t = setTimeout(() => void carica(0, []), 250);
    return () => clearTimeout(t);
  }, [carica]);

  async function apri(id: string) {
    setAperta("attesa");
    const scheda = await schedaCliente(id).catch(() => null);
    if (scheda) setAperta({ scheda });
    else { setAperta(null); setErrore("Scheda non disponibile. Riprova."); }
  }

  useEffect(() => { if (daAprire) void apri(daAprire); /* solo all'apertura */ /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [daAprire]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="min-w-60 flex-1"><span className="etichetta">Cerca</span>
          <input className="campo text-lg" type="search" placeholder="Nome, codice, codice fiscale, telefono" value={cerca} onChange={(e) => setCerca(e.target.value)} /></label>
        <button className="bottone" onClick={() => setAperta({ scheda: null })}>Nuovo cliente</button>
      </div>
      <Chip<Vista> titolo="Mostra" valore={vista} scegli={setVista} voci={[{ valore: "tutti", testo: "Tutti" }, { valore: "privati", testo: "Privati" },
        { valore: "aziende", testo: "Con P. IVA" }, { valore: "piva", testo: "Solo P. IVA" }, { valore: "doppi", testo: "Possibili doppi" }]} />
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <p role="status" className="text-sm">{r.totale} clienti</p>
      {r.righe.length === 0 ? <Vuoto icona="clienti" titolo="Nessun cliente trovato" testo="Le schede nascono da sole quando registri un reso." /> : (
        <ul className="divide-y divide-linea pannello">
          {r.righe.map((c) => (
            <li key={String(c.id)}>
              <button className="flex min-h-16 w-full items-center gap-3 px-3 text-left" onClick={() => void apri(String(c.id))}>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-bold">{c.nome || "Nome da completare"}{c.cod_clt && `, ${c.cod_clt}`}</span>
                  <span className="block truncate text-sm">{[c.cod_fiscale, c.partita_iva && `P. IVA ${c.partita_iva}`, c.telefono].filter(Boolean).join(", ")}</span>
                </span>
                {c.duplicato && <span className="rounded-full bg-giallo px-3 py-1 text-sm font-semibold">Doppio?</span>}
                <span className="text-sm">{String(c.resi)} resi, {String(c.vendite)} vendite</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {r.righe.length < r.totale && <button className="bottone-chiaro w-full" onClick={() => void carica(r.righe.length, r.righe)}>Mostra altri clienti</button>}
      {aperta && (
        <Drawer titolo={aperta !== "attesa" && !aperta.scheda ? "Nuovo cliente" : "Scheda cliente"} chiudi={() => setAperta(null)}>
          {aperta === "attesa" ? <div className="h-64 bg-carta motion-safe:animate-pulse" />
            : <ClienteScheda scheda={aperta.scheda} admin={admin} fatto={() => { setAperta(null); void carica(0, []); }} />}
        </Drawer>
      )}
    </div>
  );
}
