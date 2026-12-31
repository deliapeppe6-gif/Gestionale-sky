# Gestionale Sky Corso Mazzini

## Avvio
1. Esegui `supabase/schema.sql` nel SQL Editor di un progetto Supabase nuovo.
2. In Supabase disattiva "Allow new users to sign up", crea il tuo utente e rendilo admin (comando in fondo allo script).
3. Copia `.env.example` in `.env.local` e inserisci URL e chiave publishable.
4. `npm install` e poi `npm run dev`.

## Dove si modifica
- Voci del menu: `src/config/menu.ts`
- Colonne di una sezione: `src/features/<sezione>/columns.ts`
- Regole di calcolo: viste in `supabase/schema.sql`

## Stato
Pronti: accesso, menu, Dashboard, Giornaliero Resi/SOST.
Da fare: Chiusure Cassa, Diario Vendite, Report & Gare, Impostazioni.
La chiave secret servirà solo con la gestione utenti (Impostazioni).
