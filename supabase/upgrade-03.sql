-- Gestionale Sky: aggiornamento 03. Si può rieseguire senza errori.
-- Eseguire dopo upgrade-01.sql e upgrade-02.sql, che da qui in poi NON vanno più rieseguiti.
begin;

-- ---------- REGISTRO: email dell'autore ed esportazioni ----------
alter table public.audit_log add column if not exists email text;

create or replace function private.email_attuale() returns text
language sql stable set search_path = '' as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'email'
$$;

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
    select jsonb_object_agg(k, o -> k), jsonb_object_agg(k, n -> k) into p, d
    from jsonb_object_keys(n) k
    where (o -> k) is distinct from (n -> k) and k not in ('updated_at', 'updated_by');
    if d is null then return null; end if;
  elsif tg_op = 'DELETE' then
    p := o;   -- la riga cancellata resta qui per intero
  end if;
  insert into public.audit_log (utente, email, tabella, azione, riga, prima, dopo)
  values (auth.uid(), private.email_attuale(), tg_table_name, tg_op,
          coalesce(r->>'id', nullif(concat_ws(' ', r->>'voce_id', r->>'profile_id', r->>'data'), ''), r->>'mese', r->>'chiave', r->>'codice'), p, d);
  return null;
end $$;

create or replace function public.registra_export(sezione text, dettaglio text, righe int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'Non consentito'; end if;
  insert into public.audit_log (utente, email, tabella, azione, riga, dopo)
  values (auth.uid(), private.email_attuale(), left(sezione, 40), 'EXPORT', left(dettaglio, 200), jsonb_build_object('righe', righe));
end $$;

-- ---------- UTENTI: mai senza admin ----------
create or replace function private.proteggi_admin() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.ruolo = 'admin' and old.attivo and (new.ruolo <> 'admin' or not new.attivo) then
    perform pg_advisory_xact_lock(724001);
    if not exists (select 1 from public.profiles where id <> old.id and ruolo = 'admin' and attivo) then
      raise exception 'Deve restare almeno un admin attivo';
    end if;
  end if;
  return new;
end $$;
create or replace trigger trg_admin before update on public.profiles
  for each row execute function private.proteggi_admin();

-- ---------- MENU ----------
alter table public.opzioni drop constraint if exists opzioni_lista_check;
alter table public.opzioni add constraint opzioni_lista_check check (lista in
  ('motivo','lavorazione','tech_apparato','motivo_disdetta','motivo_sostituzione','operatore','promo','proposta_comm','tag','categoria'));
insert into public.opzioni (lista, valore, ordine) values
  ('categoria','RICARICA',1), ('categoria','ABBONAMENTO',2), ('categoria','SIM',3), ('categoria','ACCESSORIO',4), ('categoria','ALTRO',5)
on conflict (lista, valore) do nothing;

-- ---------- CLIENTI: codici uniti ----------
create table if not exists public.clienti_codici (
  cod_clt    text primary key,
  cliente_id uuid not null references public.clienti(id) on delete cascade
);
create index if not exists clienti_codici_cliente_idx on public.clienti_codici (cliente_id);
create index if not exists clienti_nome_idx on public.clienti (lower(nome));

create or replace function private.collega_cliente() returns trigger
language plpgsql set search_path = '' as $$
declare
  cf   text := case when new.cod_fiscale ~ '^[A-Z0-9]{16}$' then new.cod_fiscale end;
  piva text := case when new.cod_fiscale ~ '^\d{11}$' then new.cod_fiscale end;
begin
  -- un codice unito in passato porta alla scheda rimasta
  select a.cliente_id into new.cliente_id from public.clienti_codici a where a.cod_clt = new.cod_clt;
  if new.cliente_id is not null then return new; end if;
  insert into public.clienti (cod_clt, cod_fiscale, partita_iva)
  values (new.cod_clt, cf, piva) on conflict (cod_clt) do nothing;
  update public.clienti c
     set cod_fiscale = coalesce(c.cod_fiscale, cf), partita_iva = coalesce(c.partita_iva, piva)
   where c.cod_clt = new.cod_clt
     and ((c.cod_fiscale is null and cf is not null) or (c.partita_iva is null and piva is not null));
  select c.id into new.cliente_id from public.clienti c where c.cod_clt = new.cod_clt;
  return new;
end $$;

-- una vendita si collega al cliente solo se quel telefono è di una persona sola
create or replace function private.collega_vendita() returns trigger
language plpgsql set search_path = '' as $$
declare trovati uuid[];
begin
  new.cliente_id := null;
  if new.cellulare is not null then
    select array_agg(id) into trovati from (select id from public.clienti where telefono = new.cellulare limit 2) c;
    if array_length(trovati, 1) = 1 then new.cliente_id := trovati[1]; end if;
  end if;
  return new;
end $$;
create or replace trigger trg_cliente before insert or update of cellulare on public.diario
  for each row execute function private.collega_vendita();

create or replace function public.unisci_clienti(tieni uuid, togli uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare a public.clienti; b public.clienti;
begin
  if not private.is_admin() then raise exception 'Solo admin'; end if;
  if tieni = togli then raise exception 'Scegli due schede diverse'; end if;
  select * into a from public.clienti where id = tieni for update;
  select * into b from public.clienti where id = togli for update;
  if a.id is null or b.id is null then raise exception 'Scheda non trovata'; end if;
  update public.resi   set cliente_id = tieni where cliente_id = togli;
  update public.diario set cliente_id = tieni where cliente_id = togli;
  update public.clienti_codici set cliente_id = tieni where cliente_id = togli;
  delete from public.clienti where id = togli;
  if b.cod_clt is not null then
    insert into public.clienti_codici (cod_clt, cliente_id) values (b.cod_clt, tieni)
    on conflict (cod_clt) do update set cliente_id = excluded.cliente_id;
  end if;
  update public.clienti set
    cod_clt = coalesce(a.cod_clt, b.cod_clt), nome = coalesce(nullif(a.nome, ''), b.nome),
    cod_fiscale = coalesce(a.cod_fiscale, b.cod_fiscale), partita_iva = coalesce(a.partita_iva, b.partita_iva),
    telefono = coalesce(a.telefono, b.telefono), email = coalesce(a.email, b.email),
    note = nullif(concat_ws(E'\n', a.note, b.note), '')
  where id = tieni;
end $$;

-- ---------- RESI: stati, cronologia ----------
alter table public.resi drop constraint if exists resi_stato_check;
alter table public.resi add constraint resi_stato_check check (stato in
  ('APERTO','IN_LAVORAZIONE','ATTESA_CORRIERE','PRONTO_RITIRO','SOSTITUITO','RIMBORSATO','CHIUSO','ANNULLATO'));
alter table public.resi
  add column if not exists seriale text,
  add column if not exists note text,
  add column if not exists motivo_stato text,
  add column if not exists concluso_il timestamptz;
create index if not exists resi_seriale_idx on public.resi (seriale) where seriale is not null;
drop index if exists public.resi_aperti_idx;
create index if not exists resi_in_corso_idx on public.resi (data)
  where stato in ('APERTO','IN_LAVORAZIONE','ATTESA_CORRIERE','PRONTO_RITIRO');

create table if not exists public.resi_eventi (
  id      bigint generated always as identity primary key,
  reso_id uuid not null references public.resi(id) on delete cascade,
  da      text,
  a       text not null,
  motivo  text,
  autore  uuid references public.profiles(id) on delete set null,
  quando  timestamptz not null default now()
);
create index if not exists resi_eventi_idx on public.resi_eventi (reso_id, quando);

-- stesse regole di src/features/resi/stati.ts
create or replace function private.controlla_stato() returns trigger
language plpgsql set search_path = '' as $$
declare
  corso constant text[] := array['APERTO','IN_LAVORAZIONE','ATTESA_CORRIERE','PRONTO_RITIRO'];
  esiti constant text[] := array['SOSTITUITO','RIMBORSATO'];
  valido boolean;
  serve_motivo boolean;
begin
  if tg_op = 'INSERT' then
    if new.stato <> 'APERTO' then raise exception 'Un nuovo reso parte da APERTO'; end if;
    new.motivo_stato := null; new.concluso_il := null;
    return new;
  end if;
  if new.stato = old.stato then
    new.motivo_stato := old.motivo_stato; new.concluso_il := old.concluso_il;
    return new;
  end if;
  valido := case
    when old.stato = any(corso) then true
    when old.stato = any(esiti) then new.stato in ('CHIUSO','APERTO')
    else new.stato = 'APERTO' end;
  if not valido then raise exception 'Passaggio di stato non consentito'; end if;
  serve_motivo := new.stato = 'ANNULLATO' or not old.stato = any(corso) and new.stato = 'APERTO';
  if serve_motivo and coalesce(btrim(new.motivo_stato), '') = '' then raise exception 'Serve un motivo'; end if;
  if not serve_motivo then new.motivo_stato := null; end if;
  new.concluso_il := case when new.stato = any(corso) then null else coalesce(old.concluso_il, now()) end;
  return new;
end $$;
create or replace trigger trg_stato before insert or update on public.resi
  for each row execute function private.controlla_stato();

create or replace function private.evento_reso() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.resi_eventi (reso_id, a, autore) values (new.id, new.stato, auth.uid());
  elsif new.stato <> old.stato then
    insert into public.resi_eventi (reso_id, da, a, motivo, autore) values (new.id, old.stato, new.stato, new.motivo_stato, auth.uid());
  end if;
  return null;
end $$;
create or replace trigger trg_evento after insert or update on public.resi
  for each row execute function private.evento_reso();

-- ---------- DIARIO: categoria e altri pagamenti ----------
alter table public.diario
  add column if not exists categoria text not null default 'RICARICA',
  add column if not exists altro_metodo text check (altro_metodo in ('SATISPAY','BONIFICO'));

-- ---------- GARE: operatore e mese consolidato ----------
alter table public.gare add column if not exists consolidata boolean not null default false;
alter table public.gara_inserimenti add column if not exists operatore text not null default '';
alter table public.gara_inserimenti drop constraint if exists gara_inserimenti_pkey;
alter table public.gara_inserimenti add constraint gara_inserimenti_pkey primary key (voce_id, data, operatore);

create or replace function private.gara_aperta() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end); m date;
begin
  m := coalesce((r->>'mese')::date, date_trunc('month', (r->>'data')::date)::date);
  if exists (select 1 from public.gare where mese = m and consolidata) then
    raise exception 'Il mese è consolidato: un admin deve riaprirlo';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
do $$ declare t text; begin
  foreach t in array array['gara_voci','gara_soglie','gara_inserimenti','gara_giornaliero'] loop
    execute format('create or replace trigger trg_aperta before insert or update or delete on public.%I
      for each row execute function private.gara_aperta()', t);
  end loop;
end $$;

-- ---------- TURNI ----------
create table if not exists public.turni_codici (
  codice text primary key check (codice ~ '^[A-Z]{1,3}$'),
  nome   text not null,
  ore    numeric(4,2) not null default 0 check (ore between 0 and 24),
  lavoro boolean not null default true,   -- conta per la copertura del negozio
  ordine int not null default 0
);
insert into public.turni_codici (codice, nome, ore, lavoro, ordine) values
  ('M','Mattina',4,true,1), ('P','Pomeriggio',4,true,2), ('S','Spezzato',8,true,3), ('FO','Formazione',4,false,4),
  ('R','Riposo',0,false,5), ('FE','Ferie',0,false,6), ('PE','Permesso',0,false,7), ('MA','Malattia',0,false,8)
on conflict (codice) do nothing;

alter table public.turni alter column inizio drop not null;
alter table public.turni add column if not exists codice text not null default 'M' references public.turni_codici(codice);
create unique index if not exists turni_uno_al_giorno on public.turni (data, profile_id);

create table if not exists public.turni_mesi (
  mese       date primary key check (extract(day from mese) = 1),
  pubblicato boolean not null default false,
  bloccato   boolean not null default false
);

create or replace function private.turni_aperti() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.turni_mesi
             where bloccato and mese = date_trunc('month', case when tg_op = 'DELETE' then old.data else new.data end)::date) then
    raise exception 'Il mese è bloccato';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create or replace trigger trg_bloccati before insert or update or delete on public.turni
  for each row execute function private.turni_aperti();

-- ---------- CHECKLIST E SCADENZE ----------
alter table public.checklist_voci drop constraint if exists checklist_voci_tipo_check;
alter table public.checklist_voci add constraint checklist_voci_tipo_check check (tipo in ('APERTURA','TURNO','CHIUSURA'));

alter table public.promemoria drop constraint if exists promemoria_categoria_check;
alter table public.promemoria add constraint promemoria_categoria_check check (categoria in
  ('FATTURA','CONSEGNA','CONFERMA','FISCALE','FORNITORE','COMMERCIALE','ALTRO'));
alter table public.promemoria
  add column if not exists priorita text not null default 'NORMALE' check (priorita in ('ALTA','NORMALE','BASSA')),
  add column if not exists assegnato_a uuid references public.profiles(id) on delete set null,
  add column if not exists ricorrenza text check (ricorrenza in ('SETTIMANALE','MENSILE','TRIMESTRALE','ANNUALE')),
  add column if not exists note text,
  add column if not exists link text check (link ~ '^https://'),
  add column if not exists successiva uuid references public.promemoria(id) on delete set null;
create index if not exists promemoria_aperti_idx on public.promemoria (scadenza) where fatto_il is null;

-- completa o riapre; se la scadenza è ricorrente prepara (o toglie) la successiva
create or replace function public.completa_scadenza(quale uuid, fatta boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.promemoria; nuova uuid;
begin
  if not private.is_staff() then raise exception 'Non consentito'; end if;
  select * into r from public.promemoria where id = quale for update;
  if r.id is null or (r.fatto_il is not null) = fatta then return; end if;
  if fatta then
    if r.ricorrenza is not null and r.scadenza is not null then
      insert into public.promemoria (categoria, titolo, scadenza, priorita, assegnato_a, ricorrenza, note, link)
      values (r.categoria, r.titolo, (r.scadenza + case r.ricorrenza when 'SETTIMANALE' then interval '7 days'
                when 'MENSILE' then interval '1 month' when 'TRIMESTRALE' then interval '3 months' else interval '1 year' end)::date,
              r.priorita, r.assegnato_a, r.ricorrenza, r.note, r.link) returning id into nuova;
    end if;
    update public.promemoria set fatto_il = now(), successiva = nuova where id = quale;
  else
    update public.promemoria set fatto_il = null, successiva = null where id = quale;
    delete from public.promemoria where id = r.successiva and fatto_il is null;
  end if;
end $$;

-- ---------- LISTINO ----------
alter table public.listino add column if not exists vincoli text;

-- ---------- CASSA E ALTRE TABELLE NEL REGISTRO ----------
do $$ declare t text; begin
  foreach t in array array['turni_codici','turni_mesi','cassa_mesi','ricariche_mesi','clienti_codici'] loop
    execute format('create or replace trigger trg_audit after insert or update or delete on public.%I
      for each row execute function private.audit()', t);
  end loop;
end $$;

insert into public.parametri (chiave, valore, descrizione) values
  ('copertura_minima', 1, 'Persone minime in negozio al giorno'),
  ('giorni_avviso_scadenze', 7, 'Giorni di anticipo per segnalare una scadenza')
on conflict (chiave) do nothing;

-- ---------- PERMESSI E RLS ----------
do $$ declare t text; p text; begin
  foreach t in array array['clienti_codici','resi_eventi','turni_codici','turni_mesi','turni'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    foreach p in array array['sel','ins','upd','del','adm'] loop
      execute format('drop policy if exists %I on public.%I', p, t);
    end loop;
  end loop;
  -- cronologia dei resi e codici uniti: li scrive solo il database
  foreach t in array array['clienti_codici','resi_eventi'] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format('create policy sel on public.%I for select to authenticated using ((select private.is_staff()))', t);
  end loop;
  -- turni: scrive solo admin
  foreach t in array array['turni_codici','turni_mesi','turni'] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy ins on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy upd on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create policy del on public.%I for delete to authenticated using ((select private.is_admin()))', t);
  end loop;
end $$;
create policy sel on public.turni_codici for select to authenticated using ((select private.is_staff()));
create policy sel on public.turni_mesi   for select to authenticated using ((select private.is_staff()));
-- lo staff vede i turni pubblicati; malattie e permessi dei colleghi restano riservati
create policy sel on public.turni for select to authenticated using (
  (select private.is_admin()) or ((select private.is_staff())
    and exists (select 1 from public.turni_mesi m where m.pubblicato and m.mese = date_trunc('month', turni.data)::date)
    and (profile_id = (select auth.uid()) or codice not in ('MA','PE'))));

-- ---------- VISTE ----------
create or replace view public.q_resi with (security_invoker = true) as
select r.id, r.data, r.cod_clt, c.nome as cliente, r.motivo, r.lavorazione, r.tech_apparato, r.cod_fiscale,
       r.motivo_disdetta, r.motivo_sostituzione, r.stato, r.scadenza, p.nome as operatore,
       r.seriale, r.note,
       r.stato in ('APERTO','IN_LAVORAZIONE','ATTESA_CORRIERE','PRONTO_RITIRO') as in_corso,
       (coalesce((r.concluso_il at time zone 'Europe/Rome')::date, (now() at time zone 'Europe/Rome')::date) - r.data) as giacenza,
       r.cliente_id, r.updated_at, c.telefono
from public.resi r
left join public.clienti c on c.id = r.cliente_id
left join public.profiles p on p.id = r.created_by;

create or replace view public.q_diario with (security_invoker = true) as
select d.id, d.data, d.operatore, d.tipo, d.importo, d.contanti, d.pos, d.cliente, d.cellulare,
       d.promo_attiva, d.proposta_comm, d.esito, o.valore as tag, d.note, d.categoria, d.altro_metodo
from public.diario d left join public.opzioni o on o.id = d.tag_id;

create or replace view public.q_registro with (security_invoker = true) as
select a.id, (a.quando at time zone 'Europe/Rome')::date as data,
       to_char(a.quando at time zone 'Europe/Rome', 'HH24:MI') as ora,
       coalesce(p.nome, 'sistema') as operatore, a.tabella, a.azione, a.riga,
       a.prima::text as prima, a.dopo::text as dopo, a.email
from public.audit_log a left join public.profiles p on p.id = a.utente;

create or replace view public.v_gara_operatori with (security_invoker = true) as
select v.mese, i.operatore, sum(i.quantita)::int as pezzi,
       sum((i.quantita - i.quantita_ko) * v.punteggio * (case when v.raddoppio then 2 else 1 end)) as punti
from public.gara_inserimenti i join public.gara_voci v on v.id = i.voce_id
group by v.mese, i.operatore;
revoke all on public.v_gara_operatori from anon, authenticated;
grant select on public.v_gara_operatori to authenticated;

-- controllo reale della sicurezza, mostrato in Impostazioni
create or replace function public.stato_sicurezza() returns table (controllo text, dettaglio text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Solo admin'; end if;
  return query
    select 'Tabella senza protezione RLS'::text, c.relname::text from pg_catalog.pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and not c.relrowsecurity
    union all
    select 'Tabella leggibile senza login', c.relname::text from pg_catalog.pg_class c
      where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','v')
        and pg_catalog.has_table_privilege('anon', c.oid, 'select,insert,update,delete')
    union all
    select 'Funzione eseguibile senza login', p.proname::text from pg_catalog.pg_proc p
      where p.pronamespace = 'public'::regnamespace and pg_catalog.has_function_privilege('anon', p.oid, 'execute');
end $$;

do $$ declare f text; begin
  foreach f in array array['registra_export(text,text,int)','unisci_clienti(uuid,uuid)','completa_scadenza(uuid,boolean)','stato_sicurezza()'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on all functions in schema private from public, anon;
grant execute on function private.is_staff(), private.is_admin(), private.email_attuale() to authenticated;

commit;
