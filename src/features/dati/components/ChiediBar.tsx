"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { passaggio } from "../passaggio";

const FONTE_PAGINA: Record<string, string> = { "/resi": "resi", "/cassa": "chiusure", "/diario": "diario", "/clienti": "clienti" };

export function ChiediBar() {
  const percorso = usePathname();
  const router = useRouter();
  const [testo, setTesto] = useState("");
  if (percorso === "/dati") return null; // la pagina ha già la sua barra

  return (
    <form role="search" className="mb-4 flex gap-2 print:hidden" onSubmit={(e) => {
      e.preventDefault();
      if (!testo.trim()) return;
      passaggio.domanda = testo.trim();
      passaggio.contesto = FONTE_PAGINA[percorso] ?? null;
      setTesto("");
      router.push("/dati");
    }}>
      <input className="campo rounded-full px-5" type="search" aria-label="Chiedi ai dati" enterKeyHint="search" autoComplete="off" maxLength={300}
        placeholder="Chiedi ai dati: chi ha fatto più ricariche ieri" value={testo} onChange={(e) => setTesto(e.target.value)} />
      <button className="bottone rounded-full">Chiedi</button>
    </form>
  );
}
