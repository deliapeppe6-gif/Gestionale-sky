import "server-only";
import { createClient } from "@/lib/supabase/server";
import { oggi } from "@/lib/date";
import { descriviMisura, fonteDi, intervallo, type Col, type Filtro, type Piano } from "./catalogo";

type Client = Awaited<ReturnType<typeof createClient>>;
export type Cella = string | number | boolean | null;
export type Riga = Record<string, Cella>;
export type Risultato = {
  colonne: { chiave: string; col: Col }[];
  righe: Riga[];
  totale: number;      // righe trovate, oppure numero di gruppi
  parziale: boolean;   // calcolo fermato al tetto di sicurezza
};

const TETTO = 20_000;
const BLOCCO = 1000;

// nei filtri "or" il valore va tra virgolette; * e % sarebbero caratteri jolly
const citato = (v: string) => `"${v.replace(/[\\"]/g, "\\$&")}"`;
const senzaJolly = (v: string) => v.replace(/[%*\\]/g, "").replace(/_/g, "\\_");

function interroga(db: Client, p: Piano, selezione: string, conta: boolean) {
  const fonte = fonteDi(p.fonte);
  const giorno = oggi();
  let q = db.from(fonte.vista).select(selezione, conta ? { count: "exact" } : undefined);
  const testi = Object.keys(fonte.colonne).filter((k) => fonte.colonne[k].tipo === "testo");

  const applica = (f: Filtro) => {
    const tempo = intervallo(f, giorno);
    if (tempo) {
      if (tempo.da) q = q.gte(f.col, tempo.da);
      if (tempo.aEscluso) q = q.lt(f.col, tempo.aEscluso);
      return;
    }
    switch (f.op) {
      case "contiene":
        if (f.col !== "*") q = q.ilike(f.col, `%${senzaJolly(f.val)}%`);
        // ogni parola deve comparire in almeno una colonna
        else for (const parola of f.val.split(/\s+/).slice(0, 6))
          q = q.or(testi.map((k) => `${k}.ilike.${citato(`%${senzaJolly(parola)}%`)}`).join(","));
        break;
      case "uguale": q = fonte.colonne[f.col].tipo === "testo" && !fonte.colonne[f.col].valori
        ? q.ilike(f.col, senzaJolly(f.val)) : q.eq(f.col, f.val); break;
      case "diverso": q = q.or(`${f.col}.is.null,${f.col}.neq.${citato(f.val)}`); break;
      case "maggiore": q = q.gt(f.col, f.val); break;
      case "minore": q = q.lt(f.col, f.val); break;
      case "presente": q = q.not(f.col, "is", null); if (fonte.colonne[f.col].tipo === "testo") q = q.neq(f.col, ""); break;
      case "vuoto": q = fonte.colonne[f.col].tipo === "testo" ? q.or(`${f.col}.is.null,${f.col}.eq.""`) : q.is(f.col, null); break;
    }
  };
  p.filtri.forEach(applica);
  return q;
}

async function tutte(db: Client, p: Piano, selezione: string) {
  const righe: Riga[] = [];
  for (let da = 0; da < TETTO; da += BLOCCO) {
    const { data, error } = await interroga(db, p, selezione, false).order("id").range(da, da + BLOCCO - 1);
    if (error) throw new Error("Lettura dei dati non riuscita.");
    righe.push(...(data as unknown as Riga[]));
    if (data.length < BLOCCO) return { righe, parziale: false };
  }
  return { righe, parziale: true };
}

export function raggruppa(p: Piano, righe: Riga[]): Riga[] {
  const { fn, col } = p.misura!;
  const mappa = new Map<string, { chiavi: Riga; n: number; cent: number }>();
  for (const r of righe) {
    const chiavi = Object.fromEntries(p.gruppi.map((g) => [g, r[g]]));
    const k = JSON.stringify(p.gruppi.map((g) => r[g]));
    const v = mappa.get(k) ?? { chiavi, n: 0, cent: 0 };
    if (fn === "conta") v.n += 1;
    else if (r[col] !== null) { v.n += 1; v.cent += Math.round(Number(r[col]) * 100); }
    mappa.set(k, v);
  }
  if (!p.gruppi.length && !mappa.size) mappa.set("", { chiavi: {}, n: 0, cent: 0 });
  const verso = p.ordina?.giu === false ? 1 : -1;
  return [...mappa.values()]
    .map((v) => ({ ...v.chiavi, _misura: fn === "conta" ? v.n : fn === "somma" ? v.cent / 100 : v.n ? Math.round(v.cent / v.n) / 100 : 0 }))
    .sort((a, b) => verso * (a._misura - b._misura));
}

export async function esegui(db: Client, p: Piano, da = 0, perExport = false): Promise<Risultato> {
  const fonte = fonteDi(p.fonte);

  if (p.misura) {
    const servono = [...new Set(["id", ...p.gruppi, ...(p.misura.col ? [p.misura.col] : [])])];
    const { righe, parziale } = await tutte(db, p, servono.join(","));
    const gruppi = raggruppa(p, righe);
    return {
      colonne: [...p.gruppi.map((g) => ({ chiave: g, col: fonte.colonne[g] })),
        { chiave: "_misura", col: { titolo: p.gruppi.length ? descriviMisura({ ...p, gruppi: [] }) : descriviMisura(p), tipo: "numero" as const } }],
      righe: perExport ? gruppi : gruppi.slice(0, p.limite), totale: gruppi.length, parziale,
    };
  }

  const scelte = p.colonne.length ? p.colonne : Object.keys(fonte.colonne);
  const colonne = scelte.map((chiave) => ({ chiave, col: fonte.colonne[chiave] }));
  const selezione = [...new Set(["id", ...scelte])].join(",");
  if (perExport) {
    const { righe, parziale } = await tutte(db, p, selezione);
    return { colonne, righe, totale: righe.length, parziale };
  }
  const { data, error, count } = await interroga(db, p, selezione, true)
    .order(p.ordina?.col ?? fonte.ordine, { ascending: p.ordina ? !p.ordina.giu : false, nullsFirst: false })
    .order("id").range(da, da + p.limite - 1);
  if (error) throw new Error("Lettura dei dati non riuscita.");
  return { colonne, righe: data as unknown as Riga[], totale: count ?? data.length, parziale: false };
}
