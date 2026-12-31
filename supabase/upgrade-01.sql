-- Gestionale Sky: aggiornamento 01. Si può rieseguire senza errori.
-- Richiede che schema.sql sia già stato eseguito.
begin;

-- Cassa: fondo, uscite, contante contato, differenza
alter table public.chiusure
  add column if not exists fondo_cassa numeric(10,2) not null default 0,
  add column if not exists uscite numeric(10,2) not null default 0 check (uscite >= 0),
  add column if not exists uscite_note text,
  add column if not exists contante_contato numeric(10,2) check (contante_contato >= 0);
alter table public.chiusure
  add column if not exists differenza numeric(10,2) generated always as
    (contante_contato - (fondo_cassa + contante - uscite - contanti_versati)) stored;

create or replace view public.v_chiusure_mensili with (security_invoker = true) as
select date_trunc('month', c.data)::date as mese,
       coalesce(max(m.fondo_iniziale), 0) as fondo_iniziale,
       sum(c.tot) as tot, sum(c.contante) as contante, sum(c.pos) as pos,
       sum(c.findo_rate) as findo_rate, sum(c.contanti_versati) as contanti_versati,
       coalesce(max(m.fondo_iniziale), 0) + sum(c.contante) - sum(c.contanti_versati) - sum(c.uscite) as contante_in_cassa,
       sum(c.totale_corrispettivi) as totale_corrispettivi,
       sum(c.incassato_22) as incassato_22, sum(c.esente_iva) as esente_iva,
       sum(c.uscite) as uscite, sum(c.differenza) as differenza
from public.chiusure c
left join public.cassa_mesi m on m.mese = date_trunc('month', c.data)::date
group by 1;

-- Resi: stato e scadenza
alter table public.resi
  add column if not exists stato text not null default 'APERTO'
    check (stato in ('APERTO','IN_LAVORAZIONE','CHIUSO')),
  add column if not exists scadenza date;

-- Parametri del negozio
create table if not exists public.parametri (
  chiave text primary key,
  valore numeric(10,2) not null,
  descrizione text not null
);

-- Listino e codici ricorrenti
create table if not exists public.listino (
  id        bigint generated always as identity primary key,
  categoria text not null,
  codice    text not null,
  descrizione text not null default '',
  importo   numeric(10,2),
  ordine    int not null default 0,
  attivo    boolean not null default true,
  unique (categoria, codice)
);

-- Turni
create table if not exists public.turni (
  id         uuid primary key default gen_random_uuid(),
  data       date not null,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  inizio     time not null,
  fine       time,
  banco      text,
  note       text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (data, profile_id, inizio),
  check (fine is null or fine > inizio)
);

-- Checklist giornaliera e promemoria
create table if not exists public.checklist_voci (
  id     bigint generated always as identity primary key,
  tipo   text not null check (tipo in ('APERTURA','CHIUSURA')),
  titolo text not null,
  ordine int not null default 0,
  attivo boolean not null default true,
  unique (tipo, titolo)
);
create table if not exists public.checklist_spunte (
  voce_id bigint not null references public.checklist_voci(id) on delete cascade,
  data    date not null,
  fatto_da uuid references public.profiles(id) on delete set null,
  fatto_il timestamptz not null default now(),
  primary key (voce_id, data)
);
create table if not exists public.promemoria (
  id         uuid primary key default gen_random_uuid(),
  categoria  text not null check (categoria in ('FATTURA','CONSEGNA','CONFERMA','ALTRO')),
  titolo     text not null,
  scadenza   date,
  fatto_il   timestamptz,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function private.stamp_spunta() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.fatto_da := auth.uid();  new.fatto_il := now();
  return new;
end $$;

create or replace trigger trg_stamp before insert or update on public.turni
  for each row execute function private.stamp();
create or replace trigger trg_stamp before insert or update on public.promemoria
  for each row execute function private.stamp();
create or replace trigger trg_stamp before insert or update on public.checklist_spunte
  for each row execute function private.stamp_spunta();
create or replace trigger trg_audit after insert or update or delete on public.turni
  for each row execute function private.audit();
create or replace trigger trg_audit after insert or update or delete on public.promemoria
  for each row execute function private.audit();

-- Permessi e RLS
do $$ declare t text; begin
  foreach t in array array['parametri','listino','turni','checklist_voci','checklist_spunte','promemoria']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists sel on public.%I', t);
    execute format('drop policy if exists ins on public.%I', t);
    execute format('drop policy if exists upd on public.%I', t);
    execute format('drop policy if exists del on public.%I', t);
    execute format('drop policy if exists adm on public.%I', t);
    execute format('create policy sel on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;
  -- configurazione: scrive solo admin
  foreach t in array array['parametri','listino','checklist_voci'] loop
    execute format('create policy adm on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
  -- operatività: staff inserisce e modifica, admin cancella
  foreach t in array array['turni','promemoria','checklist_spunte'] loop
    execute format('create policy ins on public.%I for insert to authenticated with check ((select private.is_staff()))', t);
    execute format('create policy upd on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
  end loop;
  execute 'create policy del on public.turni for delete to authenticated using ((select private.is_admin()))';
  execute 'create policy del on public.promemoria for delete to authenticated using ((select private.is_admin()))';
  -- togliere una spunta è un'operazione normale
  execute 'create policy del on public.checklist_spunte for delete to authenticated using ((select private.is_staff()))';
end $$;

insert into public.parametri (chiave, valore, descrizione) values
  ('tolleranza_cassa', 1.00, 'Differenza di cassa accettata (euro)'),
  ('fondo_cassa_standard', 0, 'Fondo proposto se non c''è una chiusura precedente'),
  ('giorni_scadenza_reso', 7, 'Giorni prima che un reso aperto venga segnalato')
on conflict (chiave) do nothing;

insert into public.listino (categoria, codice, importo, ordine) values
  ('RICARICA','Ricarica 10',10,1), ('RICARICA','Ricarica 20',20,2)
on conflict (categoria, codice) do nothing;

insert into public.checklist_voci (tipo, titolo, ordine) values
  ('APERTURA','Contare il fondo cassa',1), ('APERTURA','Accendere POS e dispositivi demo',2),
  ('CHIUSURA','Chiudere il POS',1), ('CHIUSURA','Inserire la chiusura cassa',2), ('CHIUSURA','Spegnere i dispositivi demo',3)
on conflict (tipo, titolo) do nothing;

commit;
