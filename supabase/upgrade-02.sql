-- Gestionale Sky: aggiornamento 02. Si può rieseguire senza errori.
-- Eseguire dopo schema.sql e upgrade-01.sql.
begin;

-- ---------- CLIENTI & AZIENDE ----------
create table if not exists public.clienti (
  id          uuid primary key default gen_random_uuid(),
  cod_clt     text unique,
  nome        text not null default '',
  cod_fiscale text check (cod_fiscale ~ '^[A-Z0-9]{16}$'),
  partita_iva text check (partita_iva ~ '^\d{11}$'),
  telefono    text,
  email       text,
  note        text,
  created_by  uuid references public.profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index if not exists clienti_cf_idx  on public.clienti (cod_fiscale);
create index if not exists clienti_piva_idx on public.clienti (partita_iva);
create index if not exists clienti_tel_idx on public.clienti (telefono);

alter table public.resi   add column if not exists cliente_id uuid references public.clienti(id) on delete set null;
alter table public.diario add column if not exists cliente_id uuid references public.clienti(id) on delete set null;
create index if not exists resi_cliente_idx   on public.resi (cliente_id);
create index if not exists resi_aperti_idx    on public.resi (data) where stato <> 'CHIUSO';
create index if not exists diario_cliente_idx on public.diario (cliente_id);

-- ---------- VISTE SALVATE ----------
create table if not exists public.viste (
  id         uuid primary key default gen_random_uuid(),
  nome       text not null check (char_length(btrim(nome)) between 1 and 60),
  piano      jsonb not null check (jsonb_typeof(piano) = 'object' and pg_column_size(piano) < 8000),
  fissata    boolean not null default false,
  condivisa  boolean not null default false,
  created_by uuid references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists viste_autore_idx on public.viste (created_by);

-- ---------- REGISTRO MODIFICHE CON VALORI PRIMA/DOPO ----------
alter table public.audit_log
  add column if not exists prima jsonb,
  add column if not exists dopo  jsonb;
create index if not exists audit_quando_idx on public.audit_log (quando desc);
create index if not exists audit_riga_idx   on public.audit_log (tabella, riga);

create or replace function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end;
  n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
  r jsonb := coalesce(n, o);
  p jsonb;
  d jsonb;
begin
  if tg_op = 'UPDATE' then
    -- solo i campi cambiati davvero
    select jsonb_object_agg(k, o -> k), jsonb_object_agg(k, n -> k) into p, d
    from jsonb_object_keys(n) k
    where (o -> k) is distinct from (n -> k) and k not in ('updated_at', 'updated_by');
    if d is null then return null; end if;
  elsif tg_op = 'DELETE' then
    p := o;
  end if;
  insert into public.audit_log (utente, tabella, azione, riga, prima, dopo)
  values (auth.uid(), tg_table_name, tg_op,
          coalesce(r->>'id', concat_ws(' ', r->>'voce_id', r->>'data'), r->>'mese'), p, d);
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['clienti','viste','opzioni','parametri','listino','checklist_voci',
    'gare','gara_soglie','gara_voci','gara_inserimenti','gara_giornaliero']
  loop
    execute format('create or replace trigger trg_audit after insert or update or delete on public.%I
      for each row execute function private.audit()', t);
  end loop;
  foreach t in array array['clienti','viste'] loop
    execute format('create or replace trigger trg_stamp before insert or update on public.%I
      for each row execute function private.stamp()', t);
  end loop;
end $$;

-- il registro contiene dati dei clienti: qui l'admin cancella le voci vecchie
create or replace function public.pulisci_registro(giorni int) returns bigint
language plpgsql security definer set search_path = '' as $$
declare tolte bigint;
begin
  if not private.is_admin() then raise exception 'Solo admin'; end if;
  if giorni < 30 then raise exception 'Minimo 30 giorni'; end if;
  delete from public.audit_log where quando < now() - make_interval(days => giorni);
  get diagnostics tolte = row_count;
  return tolte;
end $$;
revoke all on function public.pulisci_registro(int) from public, anon;
grant execute on function public.pulisci_registro(int) to authenticated;

-- ---------- PERMESSI E RLS ----------
do $$ declare t text; begin
  foreach t in array array['clienti','viste'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    execute format('drop policy if exists sel on public.%I', t);
    execute format('drop policy if exists ins on public.%I', t);
    execute format('drop policy if exists upd on public.%I', t);
    execute format('drop policy if exists del on public.%I', t);
  end loop;
end $$;

create policy sel on public.clienti for select to authenticated using ((select private.is_staff()));
create policy ins on public.clienti for insert to authenticated with check ((select private.is_staff()));
create policy upd on public.clienti for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy del on public.clienti for delete to authenticated using ((select private.is_admin()));

-- ognuno gestisce le proprie viste; quelle condivise le vedono tutti
create policy sel on public.viste for select to authenticated
  using ((select private.is_staff()) and (condivisa or created_by = (select auth.uid())));
create policy ins on public.viste for insert to authenticated
  with check ((select private.is_staff()) and created_by = (select auth.uid()));
create policy upd on public.viste for update to authenticated
  using ((select private.is_staff()) and created_by = (select auth.uid()))
  with check ((select private.is_staff()) and created_by = (select auth.uid()));
create policy del on public.viste for delete to authenticated
  using ((select private.is_staff()) and (created_by = (select auth.uid()) or (condivisa and (select private.is_admin()))));

-- ---------- COLLEGAMENTO AUTOMATICO RESI -> CLIENTI ----------
-- Ogni reso crea o completa la scheda del suo COD CLT. I dati già presenti non vengono sovrascritti.
create or replace function private.collega_cliente() returns trigger
language plpgsql set search_path = '' as $$
declare
  cf   text := case when new.cod_fiscale ~ '^[A-Z0-9]{16}$' then new.cod_fiscale end;
  piva text := case when new.cod_fiscale ~ '^\d{11}$' then new.cod_fiscale end;
begin
  insert into public.clienti (cod_clt, cod_fiscale, partita_iva)
  values (new.cod_clt, cf, piva) on conflict (cod_clt) do nothing;
  update public.clienti c
     set cod_fiscale = coalesce(c.cod_fiscale, cf), partita_iva = coalesce(c.partita_iva, piva)
   where c.cod_clt = new.cod_clt
     and ((c.cod_fiscale is null and cf is not null) or (c.partita_iva is null and piva is not null));
  select c.id into new.cliente_id from public.clienti c where c.cod_clt = new.cod_clt;
  return new;
end $$;
create or replace trigger trg_cliente before insert or update of cod_clt, cod_fiscale on public.resi
  for each row execute function private.collega_cliente();

-- collega i resi già inseriti senza cambiarne data di modifica e registro
alter table public.resi disable trigger trg_stamp;
alter table public.resi disable trigger trg_audit;
update public.resi set cod_clt = cod_clt where cliente_id is null;
alter table public.resi enable trigger trg_stamp;
alter table public.resi enable trigger trg_audit;

-- ---------- VISTE LETTE DA "CHIEDI AI DATI" (rispettano la RLS) ----------
create or replace view public.q_clienti with (security_invoker = true) as
select c.id, c.cod_clt, c.nome,
       case when c.partita_iva is not null then 'AZIENDA' else 'PRIVATO' end as tipo,
       c.cod_fiscale, c.partita_iva, c.telefono, c.email, c.note,
       (select count(*) from public.resi r where r.cliente_id = c.id)::int as resi,
       (select count(*) from public.diario d where d.cliente_id = c.id)::int as vendite,
       exists (select 1 from public.clienti x where x.id <> c.id
               and (x.cod_fiscale = c.cod_fiscale or x.partita_iva = c.partita_iva or x.telefono = c.telefono)) as duplicato,
       (c.created_at at time zone 'Europe/Rome')::date as data
from public.clienti c;

create or replace view public.q_resi with (security_invoker = true) as
select r.id, r.data, r.cod_clt, c.nome as cliente, r.motivo, r.lavorazione, r.tech_apparato, r.cod_fiscale,
       r.motivo_disdetta, r.motivo_sostituzione, r.stato, r.scadenza, p.nome as operatore
from public.resi r
left join public.clienti c on c.id = r.cliente_id
left join public.profiles p on p.id = r.created_by;

create or replace view public.q_chiusure with (security_invoker = true) as
select data as id, data, tot, contante, pos, findo_rate, fondo_cassa, uscite, contanti_versati,
       contante_contato, differenza, totale_corrispettivi, note
from public.chiusure;

create or replace view public.q_diario with (security_invoker = true) as
select d.id, d.data, d.operatore, d.tipo, d.importo, d.contanti, d.pos, d.cliente, d.cellulare,
       d.promo_attiva, d.proposta_comm, d.esito, o.valore as tag, d.note
from public.diario d left join public.opzioni o on o.id = d.tag_id;

create or replace view public.q_registro with (security_invoker = true) as
select a.id, (a.quando at time zone 'Europe/Rome')::date as data,
       to_char(a.quando at time zone 'Europe/Rome', 'HH24:MI') as ora,
       coalesce(p.nome, 'sistema') as operatore, a.tabella, a.azione, a.riga,
       a.prima::text as prima, a.dopo::text as dopo
from public.audit_log a left join public.profiles p on p.id = a.utente;

do $$ declare v text; begin
  foreach v in array array['q_clienti','q_resi','q_chiusure','q_diario','q_registro'] loop
    execute format('revoke all on public.%I from anon, authenticated', v);
    execute format('grant select on public.%I to authenticated', v);
  end loop;
end $$;

commit;
