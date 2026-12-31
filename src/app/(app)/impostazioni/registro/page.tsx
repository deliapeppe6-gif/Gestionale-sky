import { Titolo } from "@/components/ui/Sezione";
import Link from "next/link";
import { PulisciRegistro } from "@/features/impostazioni/components/PulisciRegistro";
import { requireAdmin } from "@/lib/auth";
import { dataLunga, giornoValido, oggi, spostaGiorni } from "@/lib/date";

const PAGINA = 50;
const AZIONI: Record<string, string> = { INSERT: "Inserito", UPDATE: "Modificato", DELETE: "Eliminato", EXPORT: "Esportato" };
type Voce = { id: number; data: string; ora: string; operatore: string; email: string | null; tabella: string; azione: string; riga: string | null; prima: string | null; dopo: string | null };

const leggi = (t: string | null): Record<string, unknown> => { try { return t ? JSON.parse(t) : {}; } catch { return {}; } };
const scrivi = (v: unknown) => (v === null || v === undefined || v === "" ? "vuoto" : typeof v === "object" ? JSON.stringify(v) : String(v));

export default async function Registro({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const p = await searchParams;
  const { supabase } = await requireAdmin();
  const da = giornoValido(p.da) ? p.da : spostaGiorni(oggi(), -7);
  const a = giornoValido(p.a) ? p.a : oggi();
  const pagina = Math.max(0, Math.trunc(Number(p.pagina)) || 0);
  let q = supabase.from("q_registro").select("*").gte("data", da).lte("data", a);
  if (p.utente) q = q.eq("operatore", p.utente);
  if (p.tabella) q = q.eq("tabella", p.tabella);
  if (p.azione && AZIONI[p.azione]) q = q.eq("azione", p.azione);
  const [righe, utenti] = await Promise.all([
    q.order("id", { ascending: false }).range(pagina * PAGINA, pagina * PAGINA + PAGINA),
    supabase.from("profiles").select("nome").order("nome"),
  ]);
  if (righe.error || utenti.error) throw new Error("Lettura del registro non riuscita.");
  const voci = righe.data.slice(0, PAGINA) as Voce[];
  const altro = righe.data.length > PAGINA;
  const link = (n: number) => `/impostazioni/registro?${new URLSearchParams({ da, a, utente: p.utente ?? "", tabella: p.tabella ?? "", azione: p.azione ?? "", pagina: String(n) })}`;

  return (
    <div className="space-y-4">
      <Titolo testo="Registro modifiche" />
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label><span className="etichetta">Dal</span><input className="campo" type="date" name="da" defaultValue={da} /></label>
        <label><span className="etichetta">Al</span><input className="campo" type="date" name="a" defaultValue={a} /></label>
        <label><span className="etichetta">Utente</span><select className="campo" name="utente" defaultValue={p.utente ?? ""}><option value="">Tutti</option>
          {utenti.data.map((u) => <option key={u.nome}>{u.nome}</option>)}</select></label>
        <label><span className="etichetta">Azione</span><select className="campo" name="azione" defaultValue={p.azione ?? ""}><option value="">Tutte</option>
          {Object.entries(AZIONI).map(([k, t]) => <option key={k} value={k}>{t}</option>)}</select></label>
        <label><span className="etichetta">Sezione</span><select className="campo" name="tabella" defaultValue={p.tabella ?? ""}><option value="">Tutte</option>
          {["resi", "clienti", "diario", "chiusure", "gare", "gara_voci", "gara_inserimenti", "turni", "promemoria", "listino", "opzioni", "parametri", "profiles", "permessi", "impostazioni", "viste"].map((t) => <option key={t}>{t}</option>)}</select></label>
        <button className="bottone">Mostra</button>
      </form>
      {voci.length === 0 ? <p className="pannello p-6">Nessuna modifica in questo periodo.</p> : (
        <ul className="divide-y divide-linea pannello">{voci.map((v) => {
          const prima = leggi(v.prima);
          const dopo = leggi(v.dopo);
          const campi = [...new Set([...Object.keys(prima), ...Object.keys(dopo)])];
          return (
            <li key={v.id}><details><summary className="min-h-14 cursor-pointer px-3 py-2">
              <strong>{AZIONI[v.azione] ?? v.azione}</strong> in {v.tabella}, {v.operatore}<span className="block text-sm">{dataLunga(v.data)} alle {v.ora}{v.email && `, ${v.email}`}</span></summary>
              <dl className="space-y-1 bg-fondo px-3 py-2 text-sm">
                {campi.length === 0 && <div>Riga {v.riga}</div>}
                {campi.map((k) => <div key={k} className="break-words"><dt className="inline font-semibold">{k}: </dt><dd className="inline">
                  {k in prima && <span className="line-through">{scrivi(prima[k])}</span>} {k in dopo && scrivi(dopo[k])}</dd></div>)}</dl></details></li>
          );
        })}</ul>
      )}
      <div className="flex flex-wrap gap-2">
        {pagina > 0 && <Link className="bottone-chiaro" href={link(pagina - 1)}>Più recenti</Link>}
        {altro && <Link className="bottone-chiaro" href={link(pagina + 1)}>Più vecchie</Link>}
        <PulisciRegistro />
      </div>
    </div>
  );
}
