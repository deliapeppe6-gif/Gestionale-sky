# Gestionale Sky Corso Mazzini

## Avvio
1. Nel SQL Editor di Supabase esegui in ordine `supabase/schema.sql`, `upgrade-01.sql`, `upgrade-02.sql`.
2. In Supabase disattiva "Allow new users to sign up", crea il tuo utente e rendilo admin (comando in fondo allo script).
3. Copia `.env.example` in `.env.local` e inserisci URL e chiave publishable.
4. `npm install` e poi `npm run dev`.

## Dove si modifica
- Voci del menu: `src/config/menu.ts`
- Colonne di una sezione: `src/features/<sezione>/columns.ts`
- Dati interrogabili da "Chiedi ai dati": `src/features/dati/catalogo.ts`
- Frasi capite senza AI: `src/features/dati/regole.ts`
- Regole di calcolo: viste in `supabase/schema.sql`

## Stato
Pronti: accesso, menu, Dashboard, Chiedi ai dati, Giornaliero Resi/SOST, Chiusure cassa.
Da fare: Clienti, Diario Vendite, Report & Gare, Turni, Checklist, Listino, Impostazioni.
La chiave secret servirà solo con la gestione utenti (Impostazioni).
