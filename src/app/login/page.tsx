import { LoginForm } from "./LoginForm";

export default async function Login({ searchParams }: { searchParams: Promise<{ stato?: string }> }) {
  const { stato } = await searchParams;
  return (
    <main className="grid min-h-dvh place-items-center p-4">
      <div className="w-full max-w-sm border-t-8 border-inchiostro bg-white p-6">
        <h1 className="mb-6 text-2xl font-bold">Sky Corso Mazzini</h1>
        <LoginForm avviso={stato === "non-attivo" ? "Il tuo utente non è attivo. Chiedi a un admin." : null} />
      </div>
    </main>
  );
}
