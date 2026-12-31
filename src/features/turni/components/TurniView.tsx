"use client";

import { useOptimistic, useState } from "react";
import { Chip } from "@/components/ui/Chip";
import { dataLunga } from "@/lib/date";
import { useAzione } from "@/lib/useAzione";
import { segnaTurno, statoMese } from "../actions";
import { anomalie, ore, type Codice, type Persona, type Turno } from "../model";

const breve = (d: string) => new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(d + "T00:00:00Z"));
const num = (n: number) => String(n).replace(".", ",");
const colore = (c: Codice | undefined) => (!c ? "" : c.lavoro ? "bg-azione text-white" : c.codice === "R" ? "bg-linea" : "bg-giallo");

export function TurniView({ giorni, mese, oggi, persone, turni, codici, minimo, pubblicato, bloccato, admin, io }: {
  giorni: string[]; mese: string; oggi: string; persone: Persona[]; turni: Turno[]; codici: Codice[]; minimo: number;
  pubblicato: boolean; bloccato: boolean; admin: boolean; io: string;
}) {
  const { inCorso, errore, esegui } = useAzione();
  const [visti, ottimista] = useOptimistic(turni, (a: Turno[], t: Omit<Turno, "codice"> & { codice: string | null }) => {
    const resto = a.filter((x) => !(x.data === t.data && x.profile_id === t.profile_id));
    return t.codice === null ? resto : [...resto, t as Turno];
  });
  const settimane = Array.from({ length: giorni.length / 7 }, (_, i) => giorni.slice(i * 7, i * 7 + 7));
  const [vista, setVista] = useState<"settimana" | "mese">("settimana");
  const [s, setS] = useState(Math.max(0, settimane.findIndex((x) => x.includes(oggi))));
  const [pennello, setPennello] = useState(codici[0]?.codice ?? "");
  const mostrati = vista === "mese" ? giorni.filter((g) => g.startsWith(mese)) : settimane[s];
  const delMese = visti.filter((t) => t.data.startsWith(mese));
  const problemi = admin ? anomalie(mostrati.filter((g) => g.startsWith(mese)), persone, visti, codici, minimo) : [];
  const modificabile = admin && !bloccato;

  function tocca(data: string, p: Persona) {
    const ora = visti.find((t) => t.data === data && t.profile_id === p.id);
    const codice = pennello === "" || ora?.codice === pennello ? null : pennello;
    if (codice === null && !ora) return;
    if (ora && codice && ["FE", "MA", "PE"].includes(ora.codice) && !confirm(`${p.nome} ha già ${codici.find((c) => c.codice === ora.codice)?.nome.toLowerCase()} in questo giorno. Sostituire?`)) return;
    esegui(() => segnaTurno(data, p.id, codice, null), () => ottimista({ data, profile_id: p.id, codice, note: null }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3 print:hidden">
        <Chip titolo="Vista" valore={vista} scegli={setVista} voci={[{ valore: "settimana", testo: "Settimana" }, { valore: "mese", testo: "Mese" }]} />
        {vista === "settimana" && <div className="flex gap-2">
          <button className="bottone-chiaro" disabled={s === 0} onClick={() => setS(s - 1)}>Prima</button>
          <button className="bottone-chiaro" disabled={s === settimane.length - 1} onClick={() => setS(s + 1)}>Dopo</button></div>}
        <button className="bottone-chiaro" onClick={() => window.print()}>Stampa</button>
        {admin && <>
          <button className={pubblicato ? "bottone-chiaro" : "bottone"} disabled={inCorso} onClick={() => esegui(() => statoMese(mese, !pubblicato, bloccato))}>
            {pubblicato ? "Nascondi allo staff" : "Pubblica allo staff"}</button>
          <button className="bottone-chiaro" disabled={inCorso} onClick={() => esegui(() => statoMese(mese, pubblicato, !bloccato))}>{bloccato ? "Sblocca mese" : "Blocca mese"}</button>
        </>}
      </div>

      {!admin && !pubblicato && <p className="pannello p-6">I turni di questo mese non sono ancora stati pubblicati.</p>}
      {admin && bloccato && <p className="rounded-2xl bg-giallo p-3 font-semibold">Mese bloccato: per modificarlo premi Sblocca mese.</p>}
      {modificabile && (
        <div className="pannello p-3 print:hidden">
          <Chip titolo="Scegli il codice, poi tocca le caselle" valore={pennello} scegli={setPennello}
            voci={[...codici.map((c) => ({ valore: c.codice, testo: `${c.codice} ${c.nome}` })), { valore: "", testo: "Cancella" }]} />
        </div>
      )}
      {errore && <p role="alert" className="text-errore">{errore}</p>}

      {(admin || pubblicato) && (
        <div className="overflow-x-auto pannello">
          <table className="w-full border-collapse text-center text-sm">
            <thead className="bg-inchiostro text-white"><tr><th className="sticky left-0 bg-inchiostro px-3 py-2 text-left">Nome</th>
              {mostrati.map((g) => <th key={g} className={`min-w-12 px-1 py-2 ${g === oggi ? "bg-azione" : ""}`}>{breve(g)}</th>)}
              <th className="px-3">Ore</th></tr></thead>
            <tbody>{persone.map((p) => (
              <tr key={p.id} className="border-b border-linea">
                <th className={`sticky left-0 bg-white px-3 text-left ${p.id === io ? "text-azione" : ""}`}>{p.nome}</th>
                {mostrati.map((g) => {
                  const t = visti.find((x) => x.data === g && x.profile_id === p.id);
                  const c = codici.find((x) => x.codice === t?.codice);
                  const testo = <span className={`flex h-12 w-full items-center justify-center rounded font-bold ${colore(c)}`}>{t?.codice ?? ""}</span>;
                  return <td key={g} className={`p-0.5 ${g.startsWith(mese) ? "" : "opacity-40"}`}>{modificabile && g.startsWith(mese)
                    ? <button className="w-full rounded border border-linea" aria-label={`${p.nome}, ${dataLunga(g)}: ${c?.nome ?? "libero"}`} onClick={() => tocca(g, p)}>{testo}</button> : testo}</td>;
                })}
                <td className="px-3 font-bold">{num(ore(visti.filter((t) => t.profile_id === p.id && mostrati.includes(t.data)), codici))}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}

      {problemi.length > 0 && (
        <section className="rounded-2xl bg-giallo p-4 print:hidden"><h2 className="mb-2 font-bold">Da controllare: {problemi.length}</h2>
          <ul>{problemi.slice(0, 12).map((x) => <li key={x.data + x.testo}>{dataLunga(x.data)}: {x.testo}</li>)}</ul>
          {problemi.length > 12 && <p>e altri {problemi.length - 12}</p>}</section>
      )}
      {(admin || pubblicato) && (
        <section className="pannello p-4"><h2 className="mb-2 font-bold">Totale del mese</h2>
          <ul className="grid gap-1 sm:grid-cols-2">{persone.filter((p) => admin || p.id === io).map((p) => {
            const miei = delMese.filter((t) => t.profile_id === p.id);
            return <li key={p.id}><strong>{p.nome}</strong>: {num(ore(miei, codici))} ore, {miei.filter((t) => t.codice === "R").length} riposi, {miei.filter((t) => t.codice === "FE").length} ferie</li>;
          })}</ul></section>
      )}
      <p className="text-sm">{codici.map((c) => `${c.codice} ${c.nome}`).join(", ")}.{!admin && " Un giorno vuoto di un collega può essere un permesso o una malattia: è riservato."}</p>
    </div>
  );
}
