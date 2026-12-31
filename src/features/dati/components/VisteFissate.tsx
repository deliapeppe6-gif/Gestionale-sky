import Link from "next/link";
import type { Ruolo } from "@/config/menu";
import { createClient } from "@/lib/supabase/server";
import { esegui } from "../esegui";
import { elencoViste } from "../viste";
import { mostra } from "./Tabella";

/** Viste fissate in Dashboard: al massimo 6, ognuna con le prime 3 righe. */
export async function VisteFissate({ db, utente }:
  { db: Awaited<ReturnType<typeof createClient>>; utente: { id: string; ruolo: Ruolo } }) {
  const viste = await elencoViste(db, utente, true).catch(() => []);
  const schede = await Promise.all(viste.slice(0, 6).map(async (v) => ({
    v, r: await esegui(db, { ...v.piano, limite: 3 }).catch(() => null),
  })));
  if (!schede.length) return null;

  return (
    <section>
      <h2 className="mb-2 text-lg font-bold">Le tue viste</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        {schede.map(({ v, r }) => {
          const colonne = r ? (v.piano.misura ? r.colonne : r.colonne.slice(0, 3)) : [];
          return (
            <Link key={v.id} href={`/dati?vista=${v.id}`} className="block border border-linea bg-white p-4">
              <span className="flex items-baseline justify-between gap-3 font-bold">
                {v.nome}{r && !v.piano.misura && <span className="text-2xl">{r.totale}</span>}
              </span>
              {r === null && <span className="text-errore">Dati non disponibili</span>}
              {r?.righe.map((riga, i) => (
                <span key={i} className="mt-1 flex justify-between gap-3 text-sm">
                  {colonne.map((c) => <span key={c.chiave} className="truncate">{mostra(riga[c.chiave], c.col) || "(vuoto)"}</span>)}
                </span>
              ))}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
