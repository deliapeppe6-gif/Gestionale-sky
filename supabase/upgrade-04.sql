-- Gestionale Sky: aggiornamento 04. Si può rieseguire senza errori.
-- Eseguire dopo upgrade-03.sql.
begin;

-- ---------- IMPOSTAZIONI DEL NEGOZIO, PREFERENZE PERSONALI, PERMESSI ----------
create table if not exists public.impostazioni (
  chiave text primary key check (chiave in ('negozio','avvisi','assistente','conservazione')),
  valore jsonb not null check (jsonb_typeof(valore) = 'object' and pg_column_size(valore) < 20000)
);
create table if not exists public.preferenze (
  utente uuid primary key default auth.uid() references public.profiles(id) on delete cascade,
  dati   jsonb not null check (jsonb_typeof(dati) = 'object' and pg_column_size(dati) < 20000)
);
create table if not exists public.permessi (
  chiave   text primary key,
  titolo   text not null,
  concesso boolean not null default true,
  ordine   int not null default 0
);
insert into public.permessi (chiave, titolo, ordine) values
  ('cassa_modifica','Inserire e modificare le chiusure cassa',1),
  ('vendite_modifica','Modificare le vendite già registrate',2),
  ('clienti_modifica','Modificare le schede dei clienti',3),
  ('gare_inserisci','Inserire i pezzi della gara',4),
  ('scadenze_gestisci','Creare e modificare le scadenze',5),
  ('esporta','Esportare in Excel e CSV',6),
  ('assistente','Usare l''assistente',7)
on conflict (chiave) do nothing;

create table if not exists public.assistente_uso (
  mese      date not null,
  utente    uuid not null references public.profiles(id) on delete cascade,
  richieste int not null default 0,
  token_in  bigint not null default 0,
  token_out bigint not null default 0,
  primary key (mese, utente)
);

create or replace function private.puo(cosa text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or (private.is_staff()
    and coalesce((select p.concesso from public.permessi p where p.chiave = cosa), true))
$$;

do $$ declare t text; p text; begin
  foreach t in array array['impostazioni','preferenze','permessi','assistente_uso'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
    foreach p in array array['sel','ins','upd','del','adm'] loop
      execute format('drop policy if exists %I on public.%I', p, t);
    end loop;
  end loop;
  foreach t in array array['impostazioni','permessi'] loop
    execute format('grant select, insert, update on public.%I to authenticated', t);
    execute format('create policy sel on public.%I for select to authenticated using ((select private.is_staff()))', t);
    execute format('create policy ins on public.%I for insert to authenticated with check ((select private.is_admin()))', t);
    execute format('create policy upd on public.%I for update to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
    execute format('create or replace trigger trg_audit after insert or update or delete on public.%I for each row execute function private.audit()', t);
  end loop;
end $$;
grant select, insert, update on public.preferenze to authenticated;
create policy sel on public.preferenze for select to authenticated using ((select private.is_staff()) and utente = (select auth.uid()));
create policy ins on public.preferenze for insert to authenticated with check ((select private.is_staff()) and utente = (select auth.uid()));
create policy upd on public.preferenze for update to authenticated
  using ((select private.is_staff()) and utente = (select auth.uid())) with check (utente = (select auth.uid()));
grant select on public.assistente_uso to authenticated;
create policy sel on public.assistente_uso for select to authenticated
  using ((select private.is_admin()) or ((select private.is_staff()) and utente = (select auth.uid())));

-- i permessi valgono nel database, non solo nei pulsanti
do $$ declare r record; begin
  for r in select * from (values
    ('chiusure','insert','cassa_modifica'), ('chiusure','update','cassa_modifica'), ('diario','update','vendite_modifica'),
    ('clienti','update','clienti_modifica'), ('gara_inserimenti','insert','gare_inserisci'), ('gara_inserimenti','update','gare_inserisci'),
    ('gara_giornaliero','insert','gare_inserisci'), ('gara_giornaliero','update','gare_inserisci'),
    ('promemoria','insert','scadenze_gestisci'), ('promemoria','update','scadenze_gestisci')) x(tabella, azione, permesso)
  loop
    execute format('drop policy if exists %I on public.%I', 'perm_' || r.azione, r.tabella);
    execute format('create policy %I on public.%I as restrictive for %s to authenticated %s ((select private.puo(%L)))',
      'perm_' || r.azione, r.tabella, r.azione, case when r.azione = 'insert' then 'with check' else 'using' end, r.permesso);
  end loop;
end $$;

create or replace function public.registra_export(sezione text, dettaglio text, righe int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.puo('esporta') then raise exception 'Non consentito'; end if;
  insert into public.audit_log (utente, email, tabella, azione, riga, dopo)
  values (auth.uid(), private.email_attuale(), left(sezione, 40), 'EXPORT', left(dettaglio, 200), jsonb_build_object('righe', righe));
end $$;

create or replace function public.registra_uso(entrata int, uscita int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.puo('assistente') then raise exception 'Non consentito'; end if;
  insert into public.assistente_uso as u (mese, utente, richieste, token_in, token_out)
  values (date_trunc('month', now() at time zone 'Europe/Rome')::date, auth.uid(), 1, greatest(entrata, 0), greatest(uscita, 0))
  on conflict (mese, utente) do update set richieste = u.richieste + 1,
    token_in = u.token_in + excluded.token_in, token_out = u.token_out + excluded.token_out;
end $$;

create or replace function public.richieste_del_mese() returns int
language sql stable security definer set search_path = '' as $$
  select case when private.is_staff() then coalesce((select sum(richieste)::int from public.assistente_uso
    where mese = date_trunc('month', now() at time zone 'Europe/Rome')::date), 0) else 0 end
$$;

-- ---------- PRIVACY: cancellazione dei dati di un cliente ----------
create or replace function public.anonimizza_cliente(quale uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare codice text := '99' || lpad((floor(random() * 1e10))::bigint::text, 10, '0'); righe text[];
begin
  if not private.is_admin() then raise exception 'Solo admin'; end if;
  if not exists (select 1 from public.clienti where id = quale) then raise exception 'Scheda non trovata'; end if;
  select array_agg(x) into righe from (
    select quale::text as x union all select id::text from public.resi where cliente_id = quale
    union all select id::text from public.diario where cliente_id = quale
    union all select cod_clt from public.clienti_codici where cliente_id = quale) z;
  delete from public.clienti_codici where cliente_id = quale;
  update public.diario set cliente = null, cellulare = null, note = null where cliente_id = quale;
  update public.clienti set cod_clt = codice, nome = 'Cliente anonimizzato', cod_fiscale = null, partita_iva = null,
    telefono = null, email = null, note = null where id = quale;
  update public.resi set cod_clt = codice, cod_fiscale = null, seriale = null, note = null where cliente_id = quale;
  update public.resi_eventi set motivo = null where reso_id in (select id from public.resi where cliente_id = quale);
  -- anche le copie nel registro
  update public.audit_log set prima = null, dopo = null where riga = any(righe) and tabella in ('clienti','resi','diario','clienti_codici');
  insert into public.audit_log (utente, email, tabella, azione, riga, dopo)
  values (auth.uid(), private.email_attuale(), 'clienti', 'UPDATE', quale::text, '{"anonimizzato": true}');
end $$;

create or replace function private.clienti_inattivi(mesi int) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.clienti c
  where c.nome <> 'Cliente anonimizzato' and c.updated_at < now() - make_interval(months => mesi)
    and not exists (select 1 from public.resi r where r.cliente_id = c.id
      and (r.data > current_date - make_interval(months => mesi) or r.stato in ('APERTO','IN_LAVORAZIONE','ATTESA_CORRIERE','PRONTO_RITIRO')))
    and not exists (select 1 from public.diario d where d.cliente_id = c.id and d.data > current_date - make_interval(months => mesi))
$$;
create or replace function public.anonimizza_inattivi(mesi int, prova boolean) returns int
language plpgsql security definer set search_path = '' as $$
declare i uuid; n int := 0;
begin
  if not private.is_admin() then raise exception 'Solo admin'; end if;
  if mesi < 6 then raise exception 'Minimo 6 mesi'; end if;
  for i in select private.clienti_inattivi(mesi) loop
    n := n + 1;
    if not prova then perform public.anonimizza_cliente(i); end if;
  end loop;
  return n;
end $$;

insert into public.parametri (chiave, valore, descrizione) values
  ('giorni_autonomia_credito', 3, 'Giorni di credito ricariche sotto i quali avvisare')
on conflict (chiave) do nothing;

do $$ declare f text; begin
  foreach f in array array['registra_export(text,text,int)','registra_uso(int,int)','richieste_del_mese()','anonimizza_cliente(uuid)','anonimizza_inattivi(int,boolean)'] loop
    execute format('revoke all on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
end $$;
revoke all on all functions in schema private from public, anon;
grant execute on function private.is_staff(), private.is_admin(), private.email_attuale(), private.puo(text) to authenticated;

commit;
