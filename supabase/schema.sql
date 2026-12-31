-- =====================================================================
-- Gestionale Sky Corso Mazzini - schema Supabase (PostgreSQL) con RLS
-- Eseguire UNA volta in Supabase > SQL Editor, su un progetto nuovo.
-- =====================================================================
begin;

create schema if not exists private;          -- non esposto via API
create type public.app_role as enum ('admin','staff');

-- ---------- UTENTI ----------
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  nome       text not null default '',
  ruolo      public.app_role not null default 'staff',
  attivo     boolean not null default false,   -- un nuovo utente non vede nulla finche' un admin non lo attiva
  created_at timestamptz not null default now()
);

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
                 where p.id = (select auth.uid()) and p.attivo)
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
                 where p.id = (select auth.uid()) and p.attivo and p.ruolo = 'admin')
$$;

create function private.on_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, nome)
  values (new.id, coalesce(split_part(new.email,'@',1), ''));
  return new;
end $$;

create trigger trg_new_user after insert on auth.users
for each row execute function private.on_new_user();

-- ---------- VOCI DEI MENU A TENDINA ----------
create table public.opzioni (
  id     bigint generated always as identity primary key,
  lista  text not null check (lista in ('motivo','lavorazione','tech_apparato',
           'motivo_disdetta','motivo_sostituzione','operatore','promo','proposta_comm','tag')),
  valore text not null check (btrim(valore) <> ''),
  ordine int not null default 0,
  attivo boolean not null default true,        -- disattivare invece di cancellare
  escludi_cassa boolean not null default false, -- solo per lista 'tag'
  escludi_saldo boolean not null default false, -- solo per lista 'tag'
  unique (lista, valore)
);

-- ---------- GIORNALIERO RESI / SOST ----------
create table public.resi (
  id                  uuid primary key default gen_random_uuid(),
  data                date not null default ((now() at time zone 'Europe/Rome')::date),
  cod_clt             text not null,
  motivo              text not null,
  lavorazione         text not null,
  tech_apparato       text,
  cod_fiscale         text check (cod_fiscale = upper(cod_fiscale)),
  motivo_disdetta     text,
  motivo_sostituzione text,
  created_by          uuid references public.profiles(id) on delete set null,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
create index on public.resi (data);
create index on public.resi (cod_clt);
create index on public.resi (cod_fiscale);

-- ---------- CHIUSURE CASSA ----------
create table public.cassa_mesi (
  mese           date primary key check (extract(day from mese) = 1),
  fondo_iniziale numeric(10,2) not null default 0
);

create table public.chiusure (
  data             date primary key,           -- una chiusura al giorno
  contante         numeric(10,2) not null default 0,
  pos              numeric(10,2) not null default 0,
  findo_rate       numeric(10,2) not null default 0,  -- controllo, fuori dal TOT
  tot              numeric(10,2) generated always as (contante + pos) stored,
  contanti_versati numeric(10,2) not null default 0,
  note             text,
  incassato_22     numeric(10,2) not null default 0,
  esente_iva       numeric(10,2) not null default 0,
  totale_corrispettivi numeric(10,2) generated always as (incassato_22 + esente_iva) stored,
  created_by       uuid references public.profiles(id) on delete set null,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- ---------- DIARIO VENDITE & RICARICHE ----------
create table public.ricariche_mesi (
  mese           date primary key check (extract(day from mese) = 1),
  saldo_iniziale numeric(10,2) not null        -- es. SALDO DICEMBRE 130,00
);

create table public.diario (
  id            uuid primary key default gen_random_uuid(),
  data          date not null default ((now() at time zone 'Europe/Rome')::date),
  operatore     text not null,
  tipo          text not null default 'VENDITA' check (tipo in ('VENDITA','CARICO')),
  importo       numeric(10,2) not null,        -- CARICO plafond = negativo (es. -500)
  pz_10         int generated always as (case when tipo='VENDITA' and importo=10 and esito is distinct from 'KO' then 1 else 0 end) stored,
  pz_20         int generated always as (case when tipo='VENDITA' and importo=20 and esito is distinct from 'KO' then 1 else 0 end) stored,
  cliente       text,
  contanti      numeric(10,2) not null default 0 check (contanti >= 0),
  pos           numeric(10,2) not null default 0 check (pos >= 0),
  promo_attiva  text,
  proposta_comm text,
  esito         text check (esito in ('OK','KO')),
  cellulare     text,
  note          text,
  tag_id        bigint references public.opzioni(id) on delete restrict,  -- es. PAGATA MONTESANTO
  created_by    uuid references public.profiles(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  check ((tipo='VENDITA' and importo > 0 and contanti + pos <= importo)
      or (tipo='CARICO'  and importo < 0 and contanti = 0 and pos = 0))
);
create index on public.diario (data);
create index on public.diario (operatore);

-- ---------- REPORT & GARE ----------
-- Punteggi, soglie e target sono PER MESE: cambiare la gara di gennaio
-- non riscrive lo storico di dicembre.
create table public.gare (
  mese               date primary key check (extract(day from mese) = 1),
  giorni_override    int check (giorni_override between 1 and 31),  -- vuoto = automatico
  base_proiezione    int not null default 30,
  target_punti       numeric(8,2) not null default 0,
  target_sim         int not null default 0,
  target_bundle      int not null default 0,
  peso_cinema_sport  numeric(5,2) not null default 0.50,
  peso_calcio_uhd    numeric(5,2) not null default 0.20
);

create table public.gara_soglie (
  mese      date not null references public.gare(mese) on delete cascade,
  livello   int not null,
  punti_min numeric(8,2) not null,
  primary key (mese, livello)
);

create table public.gara_voci (
  id        bigint generated always as identity primary key,
  mese      date not null references public.gare(mese) on delete cascade,
  area      text not null check (area in ('Prospect','Parco')),
  segmento  text not null check (segmento in ('Residenziali','Business')),
  nome      text not null,
  punteggio numeric(5,2) not null check (punteggio >= 0),
  raddoppio boolean not null default false,
  ordine    int not null default 0,
  unique (mese, area, segmento, nome)
);

create table public.gara_inserimenti (
  voce_id    bigint not null references public.gara_voci(id) on delete restrict,
  data       date not null,
  quantita   int not null check (quantita >= 0),
  quantita_ko int not null default 0 check (quantita_ko >= 0 and quantita_ko <= quantita),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (voce_id, data)
);

create table public.gara_giornaliero (
  data               date primary key,
  mnp                int not null default 0 check (mnp >= 0),
  no_mnp             int not null default 0 check (no_mnp >= 0),
  tot_giornaliero    int generated always as (mnp + no_mnp) stored,
  bundle             int not null default 0 check (bundle >= 0),
  extra_cinema_sport int not null default 0 check (extra_cinema_sport >= 0),
  extra_calcio_uhd   int not null default 0 check (extra_calcio_uhd >= 0),
  updated_by         uuid references public.profiles(id) on delete set null,
  updated_at         timestamptz not null default now()
);

create function private.check_mese_voce() returns trigger
language plpgsql set search_path = '' as $$
begin
  if date_trunc('month', new.data)::date <>
     (select mese from public.gara_voci where id = new.voce_id) then
    raise exception 'La data non appartiene al mese della gara';
  end if;
  return new;
end $$;
create trigger trg_mese before insert or update on public.gara_inserimenti
for each row execute function private.check_mese_voce();

-- ---------- AUTORE E DATE (non falsificabili dal client) ----------
create function private.stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.created_by := auth.uid();  new.created_at := now();
  else
    new.created_by := old.created_by;  new.created_at := old.created_at;
  end if;
  new.updated_at := now();
  return new;
end $$;

create function private.stamp_upd() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_by := auth.uid();  new.updated_at := now();
  return new;
end $$;

create trigger trg_stamp before insert or update on public.resi     for each row execute function private.stamp();
create trigger trg_stamp before insert or update on public.chiusure for each row execute function private.stamp();
create trigger trg_stamp before insert or update on public.diario   for each row execute function private.stamp();
create trigger trg_stamp before insert or update on public.gara_inserimenti for each row execute function private.stamp_upd();
create trigger trg_stamp before insert or update on public.gara_giornaliero for each row execute function private.stamp_upd();

-- ---------- REGISTRO MODIFICHE (chi, cosa, quando; nessun dato cliente copiato) ----------
create table public.audit_log (
  id       bigint generated always as identity primary key,
  quando   timestamptz not null default now(),
  utente   uuid,
  tabella  text not null,
  azione   text not null,
  riga     text
);

create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  insert into public.audit_log (utente, tabella, azione, riga)
  values (auth.uid(), tg_table_name, tg_op, coalesce(r->>'id', r->>'data', r->>'mese'));
  return null;
end $$;

create trigger trg_audit after insert or update or delete on public.resi     for each row execute function private.audit();
create trigger trg_audit after insert or update or delete on public.chiusure for each row execute function private.audit();
create trigger trg_audit after insert or update or delete on public.diario   for each row execute function private.audit();
create trigger trg_audit after insert or update or delete on public.profiles for each row execute function private.audit();

-- ---------- VISTE DI RIEPILOGO (security_invoker = rispettano la RLS) ----------
create view public.v_chiusure_mensili with (security_invoker = true) as
select date_trunc('month', c.data)::date as mese,
       coalesce(max(m.fondo_iniziale), 0) as fondo_iniziale,
       sum(c.tot) as tot, sum(c.contante) as contante, sum(c.pos) as pos,
       sum(c.findo_rate) as findo_rate, sum(c.contanti_versati) as contanti_versati,
       coalesce(max(m.fondo_iniziale), 0) + sum(c.contante) - sum(c.contanti_versati) as contante_in_cassa,
       sum(c.totale_corrispettivi) as totale_corrispettivi,
       sum(c.incassato_22) as incassato_22, sum(c.esente_iva) as esente_iva
from public.chiusure c
left join public.cassa_mesi m on m.mese = date_trunc('month', c.data)::date
group by 1;

-- ogni movimento con l'indicazione se entra in cassa e nel saldo (KO mai)
create view public.v_diario with (security_invoker = true) as
select d.*,
       d.esito is distinct from 'KO' and not coalesce(o.escludi_cassa, false) as conta_cassa,
       d.esito is distinct from 'KO' and not coalesce(o.escludi_saldo, false) as conta_saldo
from public.diario d
left join public.opzioni o on o.id = d.tag_id;

create view public.v_ricariche_mensili with (security_invoker = true) as
with mesi as (
  select date_trunc('month', data)::date as mese from public.diario
  union select mese from public.ricariche_mesi
), mov as (
  select date_trunc('month', data)::date as mese,
         coalesce(sum(importo) filter (where conta_saldo), 0) as netto,
         coalesce(sum(pz_10) filter (where conta_cassa), 0) as pz_10,
         coalesce(sum(pz_20) filter (where conta_cassa), 0) as pz_20,
         coalesce(sum(contanti) filter (where conta_cassa), 0) as contanti,
         coalesce(sum(pos) filter (where conta_cassa), 0) as pos
  from public.v_diario group by 1
), base as (
  select m.mese,
    coalesce(
      (select r.saldo_iniziale from public.ricariche_mesi r where r.mese = m.mese),
      coalesce((select r.saldo_iniziale
                  - coalesce((select sum(d.importo) from public.v_diario d
                              where d.conta_saldo and d.data >= r.mese and d.data < m.mese), 0)
                from public.ricariche_mesi r where r.mese < m.mese
                order by r.mese desc limit 1), 0)
    ) as saldo_mese_precedente
  from mesi m
)
select b.mese, b.saldo_mese_precedente,
       b.saldo_mese_precedente - coalesce(v.netto, 0) as saldo_attuale,
       coalesce(v.pz_10, 0) as pz_10, coalesce(v.pz_20, 0) as pz_20,
       coalesce(v.contanti, 0) as contanti, coalesce(v.pos, 0) as pos
from base b left join mov v on v.mese = b.mese;

-- totale per voce (colonna "Totale punteggio" del foglio)
create view public.v_gara_voci_totali with (security_invoker = true) as
select v.id as voce_id, v.mese, v.area, v.segmento, v.nome, v.ordine,
       coalesce(sum(i.quantita), 0) as quantita,
       coalesce(sum(i.quantita_ko), 0) as quantita_ko,
       coalesce(sum(i.quantita - i.quantita_ko), 0) * v.punteggio * (case when v.raddoppio then 2 else 1 end) as punti
from public.gara_voci v
left join public.gara_inserimenti i on i.voce_id = v.id
group by v.id;

create view public.v_gara_avanzamento with (security_invoker = true) as
with p as (
  select mese,
         coalesce(sum(punti) filter (where area = 'Prospect'), 0) as prospect,
         coalesce(sum(punti) filter (where area = 'Parco'), 0)    as parco
  from public.v_gara_voci_totali group by mese
), d as (
  select date_trunc('month', data)::date as mese,
         sum(mnp) as mnp, sum(no_mnp) as no_mnp, sum(tot_giornaliero) as sim,
         sum(bundle) as bundle,
         sum(extra_cinema_sport) as ecs, sum(extra_calcio_uhd) as ecu
  from public.gara_giornaliero group by 1
), lav as (  -- giorni con almeno un inserimento nel mese
  select date_trunc('month', x.data)::date as mese, count(distinct x.data)::int as giorni
  from (select data from public.gara_inserimenti where quantita > 0
        union all select data from public.gara_giornaliero
        union all select data from public.diario
        union all select data from public.resi
        union all select data from public.chiusure) x
  where x.data <= (now() at time zone 'Europe/Rome')::date
  group by 1
), t as (
  select g.mese, coalesce(g.giorni_override, lav.giorni, 0) as giorni, g.base_proiezione, g.target_punti, g.target_sim, g.target_bundle,
         coalesce(p.prospect, 0) + coalesce(d.ecs, 0) * g.peso_cinema_sport
                                 + coalesce(d.ecu, 0) * g.peso_calcio_uhd as punti_prospect,
         coalesce(p.parco, 0) as punti_parco,
         coalesce(d.mnp, 0) as mnp, coalesce(d.no_mnp, 0) as no_mnp,
         coalesce(d.sim, 0) as sim, coalesce(d.bundle, 0) as bundle
  from public.gare g
  left join p on p.mese = g.mese
  left join d on d.mese = g.mese
  left join lav on lav.mese = g.mese
)
select t.*,
  t.punti_prospect + t.punti_parco as punti_totali,
  (select max(s.livello) from public.gara_soglie s
    where s.mese = t.mese and s.punti_min <= t.punti_prospect + t.punti_parco) as soglia_raggiunta,
  round((t.punti_prospect + t.punti_parco) / nullif(t.giorni, 0) * t.base_proiezione, 1) as proiezione_punti,
  round(t.sim::numeric    / nullif(t.giorni, 0) * t.base_proiezione, 1) as proiezione_sim,
  round(t.bundle::numeric / nullif(t.giorni, 0) * t.base_proiezione, 1) as proiezione_bundle
from t;

-- ---------- COPIA GARA SUL MESE NUOVO (solo admin) ----------
create function public.copia_gara(da date, a date) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Solo admin'; end if;
  insert into public.gare (mese, base_proiezione, target_punti, target_sim, target_bundle,
                           peso_cinema_sport, peso_calcio_uhd)
  select a, base_proiezione, target_punti, target_sim, target_bundle, peso_cinema_sport, peso_calcio_uhd
  from public.gare where mese = da;
  insert into public.gara_soglie (mese, livello, punti_min)
  select a, livello, punti_min from public.gara_soglie where mese = da;
  insert into public.gara_voci (mese, area, segmento, nome, punteggio, ordine)
  select a, area, segmento, nome, punteggio, ordine from public.gara_voci where mese = da;
end $$;

-- =====================================================================
-- SICUREZZA: permessi + Row Level Security
-- =====================================================================
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public  from public, anon;
revoke all on all functions in schema private from public, anon;
alter default privileges in schema public revoke all on tables    from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke execute on functions from anon;

grant usage on schema public to authenticated, service_role;
grant usage on schema private to authenticated;
grant execute on function private.is_staff(), private.is_admin() to authenticated;
grant execute on function public.copia_gara(date, date) to authenticated;

grant select, insert, update, delete on
  public.opzioni, public.resi, public.cassa_mesi, public.chiusure, public.ricariche_mesi,
  public.diario, public.gare, public.gara_soglie, public.gara_voci,
  public.gara_inserimenti, public.gara_giornaliero
  to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.audit_log, public.v_chiusure_mensili, public.v_ricariche_mensili, public.v_diario,
  public.v_gara_voci_totali, public.v_gara_avanzamento to authenticated;
grant all on all tables in schema public to service_role;

-- RLS attiva su TUTTE le tabelle
do $$ declare t text; begin
  foreach t in array array['profiles','opzioni','resi','cassa_mesi','chiusure','ricariche_mesi',
    'diario','gare','gara_soglie','gara_voci','gara_inserimenti','gara_giornaliero','audit_log']
  loop execute format('alter table public.%I enable row level security', t); end loop;
end $$;

-- Operazioni quotidiane: staff legge/inserisce/modifica, solo admin cancella
do $$ declare t text; begin
  foreach t in array array['resi','chiusure','diario','gara_inserimenti','gara_giornaliero']
  loop
    execute format('create policy sel on public.%I for select to authenticated using ((select private.is_staff()))', t);
    execute format('create policy ins on public.%I for insert to authenticated with check ((select private.is_staff()))', t);
    execute format('create policy upd on public.%I for update to authenticated using ((select private.is_staff())) with check ((select private.is_staff()))', t);
    execute format('create policy del on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;

-- Configurazione: staff legge, solo admin scrive
do $$ declare t text; begin
  foreach t in array array['opzioni','cassa_mesi','ricariche_mesi','gare','gara_soglie','gara_voci']
  loop
    execute format('create policy sel on public.%I for select to authenticated using ((select private.is_staff()))', t);
    execute format('create policy adm on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;

-- Profili: lo staff attivo vede i nomi, admin modifica gli ALTRI
-- (cosi' non puo' togliersi da solo l'accesso)
create policy sel on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_staff()));  -- nomi per il filtro operatore
create policy upd on public.profiles for update to authenticated
  using ((select private.is_admin()) and id <> (select auth.uid()))
  with check ((select private.is_admin()));

create policy sel on public.audit_log for select to authenticated
  using ((select private.is_admin()));

-- =====================================================================
-- DATI INIZIALI (nessun dato di clienti)
-- =====================================================================
insert into public.opzioni (lista, valore, ordine)
select lista, v, n::int from (values
  ('motivo', array['RESO APPARATI','SOAS MANUTENZIONE','RESO APPARATI BB','SOAS TLC']),
  ('lavorazione', array['RITIRATI','RITIRATI PARZIALE','SOSTITUZIONE','NO SOSTITUZIONE']),
  ('tech_apparato', array['Q BLACK','Q PLATINUM','Q MINI']),
  ('motivo_disdetta', array['/','DELEGATO','MIGRAZIONE','NON DICHIARATO','GIACENZA MAGAZZINO','SCARSO UTILIZZO','FINE TRIAL','2 CONSEGNA']),
  ('motivo_sostituzione', array['PROBLEMA HARD DISK','WILD CARD']),
  ('promo', array['WIFI + SIM','2P+SIM','3P','3P+SIM','SUB+SIM','NUOVA SIM MNP','SIM MNP','SIM NO MNP','SIM MNP 6 mesi','6 mesi','RICARICA','NULL']),
  ('proposta_comm', array['NULL'])
) s(lista, a), unnest(a) with ordinality u(v, n);
insert into public.opzioni (lista, valore, escludi_cassa, escludi_saldo)
values ('tag', 'PAGATA MONTESANTO', true, true);
-- Gli OPERATORI si aggiungono da Impostazioni.

insert into public.gare (mese, target_punti, target_sim, target_bundle)
values ('2026-12-01', 115, 60, 30);

insert into public.gara_soglie (mese, livello, punti_min)
select '2026-12-01', n::int, p
from unnest(array[0,12,35,65,115,210,330,500]::numeric[]) with ordinality u(p, n);

insert into public.gara_voci (mese, area, segmento, nome, punteggio, ordine)
select '2026-12-01', area, seg, nome, pt, ord from (values
  ('Prospect','Residenziali','Sky mobile MNP',0.30,1),
  ('Prospect','Residenziali','Sky mobile NO MNP',0.30,2),
  ('Prospect','Residenziali','Glass',2.00,3),
  ('Prospect','Residenziali','3P',3.00,4),
  ('Prospect','Residenziali','4P',3.00,5),
  ('Prospect','Residenziali','Satellitare',2.00,6),
  ('Prospect','Residenziali','Sky Stream',2.00,7),
  ('Prospect','Residenziali','Sky Wifi+ Prova Q',1.50,8),
  ('Prospect','Residenziali','Only Sky Wifi',1.00,9),
  ('Prospect','Residenziali','Prepagato Sky',0.50,10),
  ('Prospect','Residenziali','Prova Q',0.50,11),
  ('Prospect','Business','Bar',4.00,12),
  ('Prospect','Business','Sky Wifi P.iva',1.00,13),
  ('Prospect','Business','Uffici',2.00,14),
  ('Prospect','Business','Stream(Hotel) n. stanze',0.50,15),
  ('Parco','Residenziali','Glass Top Strategy',1.00,16),
  ('Parco','Residenziali','Glass Fallback',1.00,17),
  ('Parco','Residenziali','Up Tech Q/multiroom',0.50,18),
  ('Parco','Residenziali','2P',1.00,19),
  ('Parco','Residenziali','Up Kids',0.50,20),
  ('Parco','Residenziali','Up Cinema',1.00,21),
  ('Parco','Residenziali','Up Sport',1.00,22),
  ('Parco','Residenziali','Up Calcio',0.50,23),
  ('Parco','Residenziali','Up Netflix',0.50,24),
  ('Parco','Residenziali','Up UHD, HD',0.50,25),
  ('Parco','Residenziali','Riconnessione',1.50,26),
  ('Parco','Residenziali','Riconnessione Essential',1.50,27),
  ('Parco','Business','Riconnessione Business',1.00,28)
) s(area, seg, nome, pt, ord);

-- Gennaio 2027: copia di dicembre (punteggi da aggiornare quando esce la nuova gara)
insert into public.gare (mese, target_punti, target_sim, target_bundle)
select '2027-01-01', target_punti, target_sim, target_bundle from public.gare where mese='2026-12-01';
insert into public.gara_soglie select '2027-01-01', livello, punti_min from public.gara_soglie where mese='2026-12-01';
insert into public.gara_voci (mese, area, segmento, nome, punteggio, ordine)
select '2027-01-01', area, segmento, nome, punteggio, ordine from public.gara_voci where mese='2026-12-01';

-- Profili per eventuali utenti creati prima dello script
insert into public.profiles (id, nome)
select id, coalesce(split_part(email,'@',1),'') from auth.users
on conflict (id) do nothing;

commit;

-- =====================================================================
-- PRIMO ADMIN (eseguire dopo aver creato l'utente in Authentication > Users)
-- update public.profiles set ruolo='admin', attivo=true
-- where id = (select id from auth.users where email = 'TUA_EMAIL');
-- =====================================================================
