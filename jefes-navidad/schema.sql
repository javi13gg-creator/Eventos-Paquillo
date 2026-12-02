-- LOS JEFES DE LA NAVIDAD · fase 1 privada (Javi y JB)
-- Ejecutar en SQL Editor de Supabase. No modifica tablas de Paquillo.
begin;
create table if not exists public.navidad_hosts (
  user_id uuid primary key references auth.users(id) on delete cascade
);
create table if not exists public.navidad_rounds (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('vote','challenge','announcement')),
  title text not null,
  body text not null default '',
  options jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  closed_at timestamptz
);
create table if not exists public.navidad_state (
  id integer primary key check (id=1),
  round_id uuid references public.navidad_rounds(id),
  phase text not null default 'idle' check (phase in ('idle','open','closed')),
  kind text,
  title text not null default '',
  body text not null default '',
  options jsonb not null default '[]'::jsonb,
  deadline timestamptz,
  vote_count integer not null default 0,
  results jsonb,
  alert_id uuid,
  updated_at timestamptz not null default now()
);
insert into public.navidad_state(id) values(1) on conflict do nothing;
create table if not exists public.navidad_votes (
  round_id uuid not null references public.navidad_rounds(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  choice integer not null check(choice>=0),
  voted_at timestamptz not null default now(),
  primary key(round_id,user_id)
);
alter table public.navidad_hosts enable row level security;
alter table public.navidad_rounds enable row level security;
alter table public.navidad_state enable row level security;
alter table public.navidad_votes enable row level security;
revoke all on public.navidad_hosts,public.navidad_rounds,public.navidad_state,public.navidad_votes from anon,authenticated;
grant select on public.navidad_state,public.navidad_votes to authenticated;

create or replace function public.navidad_member() returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.user_profiles p where p.user_id=auth.uid());
$$;
create or replace function public.navidad_is_host() returns boolean language sql stable security definer set search_path='' as $$
 select public.navidad_member() and exists(select 1 from public.navidad_hosts h where h.user_id=auth.uid());
$$;
revoke all on function public.navidad_member(),public.navidad_is_host() from public,anon;
grant execute on function public.navidad_member(),public.navidad_is_host() to authenticated;
drop policy if exists navidad_state_read on public.navidad_state;
create policy navidad_state_read on public.navidad_state for select to authenticated using (public.navidad_is_host());
drop policy if exists navidad_own_vote on public.navidad_votes;
create policy navidad_own_vote on public.navidad_votes for select to authenticated using (public.navidad_is_host() and user_id=auth.uid());

create or replace function public.navidad_control(p_action text,p_payload jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare s public.navidad_state%rowtype; rid uuid; k text; t text; b text; opts jsonb; seconds integer; tally jsonb;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 select * into s from public.navidad_state where id=1 for update;
 if p_action='launch' then
   if s.phase='open' then raise exception 'Cierra primero la prueba actual'; end if;
   k:=p_payload->>'kind'; t:=trim(coalesce(p_payload->>'title','')); b:=coalesce(p_payload->>'body','');
   if k is null or k not in ('vote','challenge','announcement') or length(t) not between 1 and 200 or length(b)>2000 then raise exception 'Datos de prueba no válidos'; end if;
   opts:=case when k='vote' then p_payload->'options' else '[]'::jsonb end;
   if k='vote' then
     if opts is null or jsonb_typeof(opts)<>'array' then raise exception 'Opciones no válidas'; end if;
     if jsonb_array_length(opts) not between 2 and 12 or exists(select 1 from jsonb_array_elements(opts) x where jsonb_typeof(x)<>'string' or length(trim(x#>>'{}')) not between 1 and 120) then raise exception 'Introduce entre 2 y 12 opciones'; end if;
   end if;
   seconds:=coalesce((p_payload->>'seconds')::integer,0);
   if seconds not between 0 and 900 then raise exception 'Duración no válida'; end if;
   insert into public.navidad_rounds(kind,title,body,options) values(k,t,b,opts) returning id into rid;
   update public.navidad_state set round_id=rid,phase='open',kind=k,title=t,body=b,options=opts,
    deadline=case when seconds=0 then null else clock_timestamp()+make_interval(secs=>seconds) end,
    vote_count=0,results=null,alert_id=gen_random_uuid(),updated_at=now() where id=1;
 elsif p_action='close' then
   if s.phase<>'open' then raise exception 'No hay una prueba abierta'; end if;
   if s.kind='vote' then
     select jsonb_agg((select count(*) from public.navidad_votes v where v.round_id=s.round_id and v.choice=i) order by i)
     into tally from generate_series(0,jsonb_array_length(s.options)-1) i;
   end if;
   update public.navidad_rounds set closed_at=now() where id=s.round_id;
   update public.navidad_state set phase='closed',results=tally,updated_at=now() where id=1;
 elsif p_action='idle' then
   if s.phase='open' then raise exception 'Cierra primero la prueba'; end if;
   update public.navidad_state set phase='idle',round_id=null,kind=null,title='',body='',options='[]',deadline=null,vote_count=0,results=null,alert_id=null,updated_at=now() where id=1;
 elsif p_action='repeat_alert' then
   if s.phase<>'open' then raise exception 'No hay prueba abierta'; end if;
   update public.navidad_state set alert_id=gen_random_uuid(),updated_at=now() where id=1;
 else raise exception 'Acción desconocida';
 end if;
end; $$;
create or replace function public.navidad_vote(p_round uuid,p_choice integer) returns void
language plpgsql security definer set search_path='' as $$
declare s public.navidad_state%rowtype;
begin
 if not public.navidad_is_host() then raise exception 'Acceso reservado a los Jefes'; end if;
 select * into s from public.navidad_state where id=1 for update;
 if s.phase<>'open' or s.kind<>'vote' or s.round_id is distinct from p_round or (s.deadline is not null and clock_timestamp()>=s.deadline) then raise exception 'Votación cerrada'; end if;
 if p_choice is null or p_choice<0 or p_choice>=jsonb_array_length(s.options) then raise exception 'Opción no válida'; end if;
 insert into public.navidad_votes(round_id,user_id,choice) values(p_round,auth.uid(),p_choice) on conflict do nothing;
 if not found then raise exception 'Ya has votado'; end if;
 update public.navidad_state set vote_count=vote_count+1,updated_at=now() where id=1;
end; $$;
revoke all on function public.navidad_control(text,jsonb),public.navidad_vote(uuid,integer) from public,anon;
grant execute on function public.navidad_control(text,jsonb),public.navidad_vote(uuid,integer) to authenticated;
-- Solo el estado compartido viaja por Realtime; las papeletas no.
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='navidad_state') then
   alter publication supabase_realtime add table public.navidad_state;
 end if;
end $$;
commit;
-- Después, identificar las dos cuentas reales (no asumir nombres de usuario):
-- select user_id,username,role from public.user_profiles order by username;
-- insert into public.navidad_hosts(user_id) values ('UUID_JAVI'),('UUID_JB') on conflict do nothing;
-- Verificar que la lista contiene exclusivamente ambas cuentas:
-- select h.user_id,p.username from public.navidad_hosts h join public.user_profiles p on p.user_id=h.user_id;
