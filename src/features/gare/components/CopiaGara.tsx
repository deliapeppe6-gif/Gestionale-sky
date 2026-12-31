"use client";

import { nomeMese } from "@/lib/date";
import { useAzione } from "@/lib/useAzione";
import { copiaGara } from "../actions";
import type { Soglia, Voce } from "../model";

export function CopiaGara({ mese, da, soglie, voci }: { mese: string; da: string; soglie: Soglia[]; voci: Voce[] }) {
  const { inCorso, errore, esegui } = useAzione();
  return (
    <section className="pannello space-y-3 p-4">
      <h2 className="text-lg font-bold">La gara di {nomeMese(mese)} non c&apos;è ancora</h2>
      <p>Puoi crearla copiando {nomeMese(da)}: obiettivi, {soglie.length} soglie ({soglie.map((s) => s.punti_min).join(", ")}) e {voci.length} voci.
        Quantità e raddoppi non vengono copiati. Dopo potrai cambiare punteggi e soglie.</p>
      <details><summary className="min-h-12 cursor-pointer py-3 font-semibold text-azione">Vedi le voci</summary>
        <ul className="columns-2 text-sm">{voci.map((v) => <li key={v.id}>{v.nome}: {String(v.punteggio).replace(".", ",")}</li>)}</ul></details>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone" disabled={inCorso} onClick={() => esegui(() => copiaGara(da, mese))}>Crea la gara di {nomeMese(mese)}</button>
    </section>
  );
}
