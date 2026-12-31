"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { avvisa } from "@/components/ui/Avvisi";
import { Icona } from "@/components/ui/Icona";
import { MENU, type NomeIcona } from "@/config/menu";
import { usaApp } from "@/features/preferenze/Contesto";
import { cercaOvunque, type Trovato } from "../actions";

type Voce = { gruppo: string; titolo: string; sotto?: string; icona: NomeIcona | "assistente"; esegui: () => void };
const RAPIDE: [string, string, NomeIcona][] = [["Registra una vendita", "/diario", "diario"], ["Nuovo reso", "/resi?nuovo=1", "resi"], ["Chiudi la cassa", "/cassa", "cassa"],
  ["Nuova scadenza", "/checklist?nuova=1", "checklist"], ["Nuovo cliente", "/clienti?nuovo=1", "clienti"]];
const ICONE: Record<Trovato["tipo"], NomeIcona> = { Cliente: "clienti", Reso: "resi", Listino: "listino", Scadenza: "checklist" };

/** Un solo posto per trovare e fare: pagine, azioni, clienti, resi, codici. Si apre anche con Cmd+K. */
export function Cerca({ chiudi, chiedi }: { chiudi: () => void; chiedi: (testo: string) => void }) {
  const router = useRouter();
  const { utente } = usaApp();
  const [testo, setTesto] = useState("");
  const [trovati, setTrovati] = useState<Trovato[]>([]);
  const [attesa, setAttesa] = useState(false);
  const [i, setI] = useState(0);
  const finestra = useRef<HTMLDialogElement>(null);
  const richiesta = useRef(0);

  useEffect(() => { const d = finestra.current; if (d && !d.open) d.showModal(); }, []);
  useEffect(() => {
    const mia = ++richiesta.current;
    if (testo.trim().length < 2) { setTrovati([]); setAttesa(false); return; }
    setAttesa(true);
    const t = setTimeout(async () => {
      const r = await cercaOvunque(testo).catch(() => []);
      if (mia === richiesta.current) { setTrovati(r); setAttesa(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [testo]);

  const vai = (href: string) => () => { chiudi(); router.push(href); };
  const q = testo.trim().toLowerCase();
  const voci: Voce[] = [
    ...RAPIDE.filter(([n]) => !q || n.toLowerCase().includes(q)).map(([titolo, href, icona]): Voce => ({ gruppo: "Azioni", titolo, icona, esegui: vai(href) })),
    ...trovati.map((t): Voce => ({ gruppo: t.tipo === "Listino" ? "Listino, tocca per copiare" : t.tipo === "Cliente" ? "Clienti" : t.tipo === "Reso" ? "Resi" : "Scadenze", titolo: t.titolo, sotto: t.sotto, icona: ICONE[t.tipo],
      esegui: t.copia ? () => { navigator.clipboard.writeText(t.copia as string).then(() => avvisa(`${t.copia} copiato`), () => avvisa("Copia non consentita dal browser")); chiudi(); } : vai(t.href) })),
    ...MENU.filter((v) => (!v.soloAdmin || utente.ruolo === "admin") && (!q || v.titolo.toLowerCase().includes(q))).map((v): Voce => ({ gruppo: "Pagine", titolo: v.titolo, icona: v.icona, esegui: vai(v.href) })),
    ...(q.length > 2 ? [{ gruppo: "Assistente", titolo: `Chiedi: ${testo.trim()}`, icona: "assistente", esegui: () => { chiudi(); chiedi(testo.trim()); } } as Voce] : []),
  ];
  const scelta = Math.min(i, voci.length - 1);

  return (
    <dialog ref={finestra} aria-label="Cerca" onCancel={(e) => { e.preventDefault(); chiudi(); }} onClick={(e) => e.target === finestra.current && chiudi()}
      className="m-0 mx-auto mt-[8dvh] w-[min(42rem,calc(100vw-2rem))] rounded-xl border border-linea bg-carta p-0 text-inchiostro backdrop:bg-notte/50">
      <div className="flex items-center gap-3 border-b border-linea px-4">
        <Icona nome="cerca" className="size-5 text-tenue" />
        <input autoFocus style={{ outline: "none" }} className="min-h-14 min-w-0 flex-1 bg-transparent text-lg outline-none" aria-label="Cerca o fai" placeholder="Cerca un cliente, un seriale, un codice, un'azione" value={testo}
          onChange={(e) => { setTesto(e.target.value); setI(0); }} onKeyDown={(e) => {
            if (e.key === "ArrowDown") { e.preventDefault(); setI((scelta + 1) % voci.length); }
            if (e.key === "ArrowUp") { e.preventDefault(); setI((scelta - 1 + voci.length) % voci.length); }
            if (e.key === "Enter") { e.preventDefault(); voci[scelta]?.esegui(); }
          }} />
        <button className="grid size-11 place-items-center" aria-label="Chiudi ricerca" onClick={chiudi}><Icona nome="chiudi" className="size-5" /></button>
      </div>
      <ul className="max-h-[60dvh] overflow-y-auto p-2">
        {voci.map((v, n) => (
          <li key={v.gruppo + v.titolo + n}>
            {(n === 0 || voci[n - 1].gruppo !== v.gruppo) && <p className="px-3 pb-1 pt-3 text-sm text-tenue">{v.gruppo}</p>}
            <button className={`flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left ${n === scelta ? "bg-azione/12" : ""}`} onPointerMove={() => n !== i && setI(n)} onClick={v.esegui}>
              <Icona nome={v.icona} className="size-5 text-tenue" /><span className="min-w-0 flex-1 truncate">{v.titolo}{v.sotto && <span className="ml-2 text-sm text-tenue">{v.sotto}</span>}</span></button>
          </li>
        ))}
        {attesa && <li className="px-3 py-3 text-sm text-tenue">Cerco nell&apos;archivio</li>}
      </ul>
    </dialog>
  );
}
