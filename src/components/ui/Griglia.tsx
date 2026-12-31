"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { leggiImporto } from "@/features/cassa/model";
import { avvisa } from "./Avvisi";
import { Icona } from "./Icona";

export type ColonnaG<T> = {
  chiave: string; titolo: string; tipo?: "testo" | "numero" | "euro" | "data"; valore: (r: T) => string | number | null; mostra?: (r: T) => React.ReactNode;
  /** Se c'è, la cella si modifica con un tocco. `scelte` la trasforma in un menu. */
  modifica?: { scelte?: { valore: string; testo: string }[]; salva: (r: T, valore: string) => void; consentita?: (r: T) => boolean };
  totale?: boolean;
};
type Vista = { ordine: string[]; nascoste: string[]; per: string | null; giu: boolean };

const euro = new Intl.NumberFormat("it-IT", { style: "currency", currency: "EUR" });
const numero = new Intl.NumberFormat("it-IT", { maximumFractionDigits: 2 });
const scrivi = (v: string | number | null, tipo?: string) => v === null || v === "" ? "" : tipo === "euro" ? euro.format(Number(v)) : tipo === "numero" ? numero.format(Number(v))
  : tipo === "data" ? String(v).split("-").reverse().join("/") : String(v);
const PASSO = 200;

/** Tabella da lavoro come in un foglio: ordina, filtra per colonna, sposta e nascondi colonne, modifica le celle, seleziona e somma.
 *  La disposizione delle colonne resta salvata su questo dispositivo. */
export function Griglia<T extends { id: string | number }>({ nome, righe, colonne, apri, azioni }: {
  nome: string; righe: T[]; colonne: ColonnaG<T>[]; apri?: (r: T) => void; azioni?: (scelte: T[], pulisci: () => void) => React.ReactNode;
}) {
  const [vista, setVista] = useState<Vista>({ ordine: colonne.map((c) => c.chiave), nascoste: [], per: null, giu: true });
  const [filtri, setFiltri] = useState<Record<string, string>>({});
  const [conFiltri, setConFiltri] = useState(false);
  const [menu, setMenu] = useState(false);
  const [scelte, setScelte] = useState<Set<T["id"]>>(new Set());
  const [cella, setCella] = useState<{ id: T["id"]; chiave: string } | null>(null);
  const [quante, setQuante] = useState(PASSO);
  const letto = useRef(false);

  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(`griglia-${nome}`) ?? "null") as Vista | null;
      if (v && Array.isArray(v.ordine) && Array.isArray(v.nascoste)) setVista(v);
    } catch { /* memoria del browser non disponibile: si parte dalla disposizione base */ }
    letto.current = true;
  }, [nome]);
  const cambiaVista = (x: Partial<Vista>) => {
    const v = { ...vista, ...x };
    setVista(v);
    try { localStorage.setItem(`griglia-${nome}`, JSON.stringify(v)); } catch { /* come sopra */ }
  };

  const ordinate = useMemo(() => {
    const note = vista.ordine.flatMap((k) => colonne.find((c) => c.chiave === k) ?? []);
    return [...note, ...colonne.filter((c) => !vista.ordine.includes(c.chiave))];
  }, [vista.ordine, colonne]);
  const visibili = ordinate.filter((c) => !vista.nascoste.includes(c.chiave));

  const dati = useMemo(() => {
    const attivi = Object.entries(filtri).filter(([, v]) => v.trim());
    const f = righe.filter((r) => attivi.every(([k, v]) => {
      const c = colonne.find((x) => x.chiave === k);
      if (!c) return true;
      const cerca = v.trim().toLowerCase();
      const confronto = /^([<>])\s*(-?[\d.,]+)$/.exec(cerca);
      if (confronto && (c.tipo === "euro" || c.tipo === "numero")) {
        const n = Number(confronto[2].replace(",", "."));
        const x = c.valore(r);
        return x !== null && (confronto[1] === ">" ? Number(x) > n : Number(x) < n);
      }
      return scrivi(c.valore(r), c.tipo).toLowerCase().includes(cerca);
    }));
    const c = colonne.find((x) => x.chiave === vista.per);
    if (!c) return f;
    const verso = vista.giu ? -1 : 1;
    return [...f].sort((a, b) => {
      const x = c.valore(a), y = c.valore(b);
      if (x === null || x === "") return 1;
      if (y === null || y === "") return -1;
      return verso * (typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), "it", { numeric: true }));
    });
  }, [righe, colonne, filtri, vista.per, vista.giu]);

  const mostrate = dati.slice(0, quante);
  const selezionate = dati.filter((r) => scelte.has(r.id));
  const base = selezionate.length ? selezionate : dati;
  const pulisci = () => setScelte(new Set());
  const sposta = (k: string, d: number) => {
    const o = ordinate.map((c) => c.chiave);
    const i = o.indexOf(k), j = i + d;
    if (j < 0 || j >= o.length) return;
    [o[i], o[j]] = [o[j], o[i]];
    cambiaVista({ ordine: o });
  };
  async function copia() {
    const testo = [visibili.map((c) => c.titolo), ...base.map((r) => visibili.map((c) => { const v = c.valore(r); return typeof v === "number" ? String(v).replace(".", ",") : (v ?? "").replace(/[\t\n]/g, " "); }))]
      .map((r) => r.join("\t")).join("\n");
    try { await navigator.clipboard.writeText(testo); avvisa(`${base.length} righe copiate: incollale in Excel o Numbers`); }
    catch { avvisa("Copia non consentita dal browser"); }
  }
  /** Dopo una modifica si passa alla cella modificabile sotto (Invio) o accanto (Tab). */
  function vicina(id: T["id"], chiave: string, dove: "giu" | "destra") {
    if (dove === "giu") {
      const sotto = mostrate[mostrate.findIndex((r) => r.id === id) + 1];
      return setCella(sotto ? { id: sotto.id, chiave } : null);
    }
    const r = mostrate.find((x) => x.id === id);
    const dopo = visibili.slice(visibili.findIndex((c) => c.chiave === chiave) + 1).find((c) => c.modifica && r && (c.modifica.consentita?.(r) ?? true));
    setCella(dopo ? { id, chiave: dopo.chiave } : null);
  }

  return (
    <div className="pannello">
      <div className="flex flex-wrap items-center gap-2 border-b border-linea p-2">
        <button className={conFiltri ? "bottone" : "bottone-chiaro"} aria-pressed={conFiltri} onClick={() => { setConFiltri(!conFiltri); if (conFiltri) setFiltri({}); }}>Filtri</button>
        <button className={menu ? "bottone" : "bottone-chiaro"} aria-expanded={menu} onClick={() => setMenu(!menu)}><Icona nome="colonne" className="size-5" />Colonne</button>
        <button className="bottone-chiaro" onClick={() => void copia()}>Copia{selezionate.length > 0 && " selezione"}</button>
        {selezionate.length > 0 ? <><span className="px-2 font-medium">{selezionate.length} selezionate</span>{azioni?.(selezionate, pulisci)}
          <button className="min-h-11 px-3 text-tenue" onClick={pulisci}>Deseleziona</button></> : <span className="px-2 text-sm text-tenue">{dati.length} righe</span>}
      </div>
      {menu && (
        <ul className="grid gap-x-6 border-b border-linea p-3 sm:grid-cols-2 lg:grid-cols-3">
          {ordinate.map((c, i) => (
            <li key={c.chiave} className="flex items-center gap-1">
              <label className="flex min-h-11 flex-1 items-center gap-3"><input type="checkbox" className="size-5" checked={!vista.nascoste.includes(c.chiave)}
                disabled={visibili.length === 1 && visibili[0].chiave === c.chiave}
                onChange={(e) => cambiaVista({ nascoste: e.target.checked ? vista.nascoste.filter((k) => k !== c.chiave) : [...vista.nascoste, c.chiave] })} />{c.titolo}</label>
              <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === 0} aria-label={`Sposta ${c.titolo} prima`} onClick={() => sposta(c.chiave, -1)}><Icona nome="su" className="size-5" /></button>
              <button className="grid size-11 place-items-center disabled:opacity-30" disabled={i === ordinate.length - 1} aria-label={`Sposta ${c.titolo} dopo`} onClick={() => sposta(c.chiave, 1)}><Icona nome="giu" className="size-5" /></button>
            </li>
          ))}
        </ul>
      )}
      <div className="max-h-[70dvh] overflow-auto overscroll-contain">
        <table className="w-full border-separate border-spacing-0 whitespace-nowrap text-left text-sm">
          <thead className="sticky top-0 z-10 bg-fondo">
            <tr>
              <th className="w-11 border-b border-linea"><label className="grid size-11 place-items-center"><input type="checkbox" className="size-5" aria-label="Seleziona tutto"
                checked={dati.length > 0 && selezionate.length === dati.length} onChange={(e) => setScelte(e.target.checked ? new Set(dati.map((r) => r.id)) : new Set())} /></label></th>
              {visibili.map((c) => {
                const su = vista.per === c.chiave;
                return (
                  <th key={c.chiave} aria-sort={su ? (vista.giu ? "descending" : "ascending") : "none"} className="border-b border-l border-linea">
                    <button className={`flex min-h-11 w-full items-center gap-1 px-3 font-semibold ${c.tipo === "euro" || c.tipo === "numero" ? "justify-end" : ""}`}
                      onClick={() => cambiaVista(!su ? { per: c.chiave, giu: c.tipo === "euro" || c.tipo === "numero" || c.tipo === "data" } : vista.giu ? { giu: false } : { per: null, giu: true })}>
                      {c.titolo}{su && <Icona nome={vista.giu ? "giu" : "su"} className="size-4" />}</button>
                  </th>
                );
              })}
            </tr>
            {conFiltri && (
              <tr><td className="border-b border-linea" />{visibili.map((c) => (
                <td key={c.chiave} className="border-b border-l border-linea p-1"><input className="campo min-w-24 text-sm" aria-label={`Filtra ${c.titolo}`} placeholder={c.tipo === "euro" || c.tipo === "numero" ? "> 10" : "contiene"}
                  value={filtri[c.chiave] ?? ""} onChange={(e) => setFiltri({ ...filtri, [c.chiave]: e.target.value })} /></td>))}</tr>
            )}
          </thead>
          <tbody>
            {mostrate.map((r) => (
              <tr key={r.id} className={`[content-visibility:auto] ${scelte.has(r.id) ? "bg-azione/10" : ""}`}>
                <td className="border-b border-linea"><label className="grid size-11 place-items-center"><input type="checkbox" className="size-5" aria-label="Seleziona riga" checked={scelte.has(r.id)}
                  onChange={(e) => { const s = new Set(scelte); if (e.target.checked) s.add(r.id); else s.delete(r.id); setScelte(s); }} /></label></td>
                {visibili.map((c, i) => {
                  const viva = cella?.id === r.id && cella?.chiave === c.chiave;
                  const si = c.modifica && (c.modifica.consentita?.(r) ?? true);
                  const destra = c.tipo === "euro" || c.tipo === "numero";
                  return (
                    <td key={c.chiave} className="border-b border-l border-linea p-0">
                      {viva && c.modifica ? (
                        <Editor c={c} r={r} fine={(dove) => (dove ? vicina(r.id, c.chiave, dove) : setCella(null))} />
                      ) : si || (apri && i === 0) ? (
                        <button className={`block min-h-11 w-full max-w-72 truncate px-3 ${destra ? "text-right" : "text-left"} ${si ? "hover:bg-azione/10" : "font-semibold text-azione"}`}
                          onClick={() => (si ? setCella({ id: r.id, chiave: c.chiave }) : apri?.(r))}>{c.mostra?.(r) ?? scrivi(c.valore(r), c.tipo) ?? ""}</button>
                      ) : <span className={`block max-w-72 truncate px-3 ${destra ? "text-right" : ""}`}>{c.mostra?.(r) ?? scrivi(c.valore(r), c.tipo)}</span>}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          {visibili.some((c) => c.totale) && (
            <tfoot className="sticky bottom-0 bg-fondo font-semibold"><tr><td className="border-t border-linea" />{visibili.map((c, i) => (
              <td key={c.chiave} className={`h-11 border-l border-t border-linea px-3 ${c.totale ? "text-right" : ""}`}>
                {c.totale ? scrivi(base.reduce((s, r) => s + Math.round(Number(c.valore(r) ?? 0) * 100), 0) / 100, c.tipo) : i === 0 ? (selezionate.length ? "Totale selezione" : "Totale") : ""}</td>))}</tr></tfoot>
          )}
        </table>
      </div>
      {dati.length === 0 && <p className="p-6">Nessuna riga con questi filtri.</p>}
      {quante < dati.length && <button className="min-h-12 w-full border-t border-linea font-medium text-azione" onClick={() => setQuante(quante + PASSO)}>Mostra altre righe</button>}
    </div>
  );
}

function Editor<T extends { id: string | number }>({ c, r, fine }: { c: ColonnaG<T>; r: T; fine: (dove?: "giu" | "destra") => void }) {
  const iniziale = String(c.valore(r) ?? "").replace(".", c.tipo === "euro" || c.tipo === "numero" ? "," : ".");
  const [t, setT] = useState(iniziale);
  const [errato, setErrato] = useState(false);
  const chiuso = useRef(false);
  function salva(dove?: "giu" | "destra", valore = t) {
    if (chiuso.current) return;
    let v = valore.trim();
    if ((c.tipo === "euro" || c.tipo === "numero") && v) {
      const n = leggiImporto(v);
      if (n === null) return setErrato(true);
      v = String(n);
    }
    chiuso.current = true;
    if (valore.trim() !== iniziale.trim()) c.modifica?.salva(r, v);
    fine(dove);
  }
  const tasti = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") { e.preventDefault(); salva("giu"); }
    if (e.key === "Tab") { e.preventDefault(); salva("destra"); }
    if (e.key === "Escape") { e.stopPropagation(); chiuso.current = true; fine(); }
  };
  if (c.modifica?.scelte) return (
    <select autoFocus className="campo min-w-36 rounded-none border-azione" aria-label={c.titolo} defaultValue={iniziale} onKeyDown={(e) => e.key === "Escape" && tasti(e)}
      onBlur={() => { if (!chiuso.current) { chiuso.current = true; fine(); } }} onChange={(e) => salva(undefined, e.target.value)}>
      {!c.modifica.scelte.some((s) => s.valore === iniziale) && <option value={iniziale}>{iniziale || "Scegli"}</option>}
      {c.modifica.scelte.map((s) => <option key={s.valore} value={s.valore}>{s.testo}</option>)}
    </select>
  );
  return <input autoFocus aria-label={c.titolo} aria-invalid={errato} className={`campo min-w-28 rounded-none ${errato ? "border-errore" : "border-azione"}`} type={c.tipo === "data" ? "date" : "text"}
    inputMode={c.tipo === "euro" || c.tipo === "numero" ? "decimal" : undefined} value={t} onChange={(e) => { setErrato(false); setT(e.target.value); }} onKeyDown={tasti} onBlur={() => salva()} />;
}
