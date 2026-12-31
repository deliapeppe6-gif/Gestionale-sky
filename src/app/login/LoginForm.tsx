"use client";

import { useActionState } from "react";
import { accedi } from "./actions";

export function LoginForm({ avviso }: { avviso: string | null }) {
  const [errore, invia, inCorso] = useActionState(accedi, avviso);
  return (
    <form action={invia} className="space-y-4">
      <label className="block">
        <span className="etichetta">Email</span>
        <input className="campo" type="email" name="email" autoComplete="username" required />
      </label>
      <label className="block">
        <span className="etichetta">Password</span>
        <input className="campo" type="password" name="password" autoComplete="current-password" required />
      </label>
      {errore && <p role="alert" className="text-errore">{errore}</p>}
      <button className="bottone w-full" disabled={inCorso}>{inCorso ? "Accesso in corso" : "Accedi"}</button>
    </form>
  );
}
