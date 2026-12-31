"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Avviso di connessione assente; quando torna la rete ricarica i dati. */
export function Offline() {
  const router = useRouter();
  const [assente, setAssente] = useState(false);
  useEffect(() => {
    const via = () => setAssente(true);
    const torna = () => { setAssente(false); router.refresh(); };
    if (!navigator.onLine) via();
    window.addEventListener("offline", via);
    window.addEventListener("online", torna);
    return () => { window.removeEventListener("offline", via); window.removeEventListener("online", torna); };
  }, [router]);
  return assente ? (
    <p role="alert" className="mb-4 bg-errore p-3 font-semibold text-white">
      Connessione assente. Quello che vedi può non essere aggiornato e i salvataggi non partono.
    </p>
  ) : null;
}
