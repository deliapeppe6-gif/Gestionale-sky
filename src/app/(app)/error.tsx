"use client";

export default function Errore({ reset }: { reset: () => void }) {
  return (
    <div role="alert">
      <p className="mb-3">I dati non si sono caricati. Controlla la connessione e riprova.</p>
      <button className="bottone" onClick={reset}>Riprova</button>
    </div>
  );
}
