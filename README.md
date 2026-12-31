# Gestionale Sky Corso Mazzini

## Avvio
1. Nel SQL Editor di Supabase esegui in ordine `supabase/schema.sql`, `upgrade-01.sql`, `upgrade-02.sql`, `upgrade-03.sql`, `upgrade-04.sql`. Dopo lo 03 non rieseguire più 01 e 02.
2. In Supabase disattiva "Allow new users to sign up", crea il tuo utente e rendilo admin (comando in fondo allo script).
3. Copia `.env.example` in `.env.local` e inserisci URL e chiave publishable.
4. `npm install` e poi `npm run dev`.

## Dove si modifica
- Voci del menu: `src/config/menu.ts`
- Gesti sulle righe, menu, schede: `src/components/ui/{Riga,Menu,Drawer}.tsx`; movimento: `src/lib/movimento.ts`
- Vendite senza rete: `src/features/diario/sospese.ts`
- Colonne di una sezione: `src/features/<sezione>/columns.ts`
- Dati interrogabili dall'assistente e da Esplora dati: `src/features/dati/catalogo.ts`
- Frasi capite senza AI: `src/features/dati/regole.ts`
- Controlli automatici ("Da risolvere"): `src/features/assistente/diagnosi.ts`
- Dati nascosti all'AI: `src/features/assistente/maschera.ts`
- Azioni che l'assistente può proporre: `src/features/assistente/tipi.ts` e `azioni.ts`
- Regole di calcolo: viste in `supabase/schema.sql`

## Stato
Tutte le sezioni del menu sono attive. I nuovi utenti si creano in Supabase e si attivano da Impostazioni: non serve nessuna chiave secret.
