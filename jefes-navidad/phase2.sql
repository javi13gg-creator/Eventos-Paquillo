-- LOS JEFES DE LA NAVIDAD · FASE 2 (ejecutar tras schema.sql)
-- Migración aditiva. Conserva fase 1, cuentas y módulos de Paquillo.
begin;
create table if not exists public.nav2_gate(
 id integer primary key check(id=1), is_live boolean not null default false
);
insert into public.nav2_gate(id) values(1) on conflict do nothing;
create table if not exists public.nav2_workspace(
 room text primary key check(room in ('rehearsal','live','library')),
 revision bigint not null default 0,
 data jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
insert into public.nav2_workspace(room,data) values
 ('rehearsal','{"participants":[],"teams":[],"ledger":[]}'),
 ('live','{"participants":[],"teams":[],"ledger":[]}'),
 ('library','{"games":[]}')
on conflict do nothing;
create table if not exists public.nav2_rounds(
 id uuid primary key default gen_random_uuid(),
 room text not null check(room in ('rehearsal','live')),
 kind text not null check(kind in ('vote','quiz','challenge','announcement','draw')),
 title text not null, body text not null default '',
 options jsonb not null default '[]', correct integer,
 points integer not null default 0, game_id text,
 started_at timestamptz not null default now(), closed_at timestamptz,
 results jsonb, created_by uuid references auth.users(id)
);
create table if not exists public.nav2_state(
 room text primary key check(room in ('rehearsal','live')),
 round_id uuid references public.nav2_rounds(id),
 phase text not null default 'idle' check(phase in ('idle','open','closed','ranking')),
 kind text, title text not null default '', body text not null default '',
 options jsonb not null default '[]', deadline timestamptz,
 vote_count integer not null default 0, results jsonb, correct integer,
 alert_id uuid, ranking jsonb, updated_at timestamptz not null default now()
);
insert into public.nav2_state(room) values('rehearsal'),('live') on conflict do nothing;
create table if not exists public.nav2_votes(
 round_id uuid not null references public.nav2_rounds(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 choice integer not null check(choice>=0), voted_at timestamptz not null default now(),
 primary key(round_id,user_id)
);
alter table public.nav2_gate enable row level security;
alter table public.nav2_workspace enable row level security;
alter table public.nav2_rounds enable row level security;
alter table public.nav2_state enable row level security;
alter table public.nav2_votes enable row level security;
revoke all on public.nav2_gate,public.nav2_workspace,public.nav2_rounds,public.nav2_state,public.nav2_votes from anon,authenticated;
grant select on public.nav2_gate,public.nav2_workspace,public.nav2_rounds,public.nav2_state,public.nav2_votes to authenticated;

create or replace function public.nav2_can_play(p_room text) returns boolean language sql stable security definer set search_path='' as $$
 select p_room in ('rehearsal','live') and (public.navidad_is_host() or
 (p_room='live' and public.navidad_member() and exists(select 1 from public.nav2_gate where id=1 and is_live)));
$$;
revoke all on function public.nav2_can_play(text) from public,anon;
grant execute on function public.nav2_can_play(text) to authenticated;
drop policy if exists nav2_gate_read on public.nav2_gate;
create policy nav2_gate_read on public.nav2_gate for select to authenticated using(public.navidad_member());
drop policy if exists nav2_workspace_read on public.nav2_workspace;
create policy nav2_workspace_read on public.nav2_workspace for select to authenticated using(public.navidad_is_host());
drop policy if exists nav2_rounds_read on public.nav2_rounds;
create policy nav2_rounds_read on public.nav2_rounds for select to authenticated using(public.navidad_is_host());
drop policy if exists nav2_state_read on public.nav2_state;
create policy nav2_state_read on public.nav2_state for select to authenticated using(public.nav2_can_play(room));
-- Los jugadores recuperan exclusivamente su respuesta a través de RPC (sin acceso a historial privado).
drop policy if exists nav2_votes_read on public.nav2_votes;
create policy nav2_votes_read on public.nav2_votes for select to authenticated using(public.navidad_is_host() and user_id=auth.uid());

create or replace function public.nav2_save(p_room text,p_revision bigint,p_data jsonb) returns bigint
language plpgsql security definer set search_path='' as $$
declare rev bigint;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if jsonb_typeof(p_data) is distinct from 'object' or octet_length(p_data::text)>1000000 then raise exception 'Datos demasiado grandes o inválidos'; end if;
 if p_room='library' then
   if jsonb_typeof(p_data->'games') is distinct from 'array' then raise exception 'Biblioteca inválida'; end if;
 else
   if p_room not in ('rehearsal','live') or jsonb_typeof(p_data->'participants') is distinct from 'array' or jsonb_typeof(p_data->'teams') is distinct from 'array' or jsonb_typeof(p_data->'ledger') is distinct from 'array' then raise exception 'Espacio inválido'; end if;
 end if;
 update public.nav2_workspace set data=p_data,revision=revision+1,updated_at=now() where room=p_room and revision=p_revision returning revision into rev;
 if not found then raise exception 'Otro Jefe ha cambiado los datos. Actualiza y vuelve a intentarlo.'; end if;
 return rev;
end; $$;
create or replace function public.nav2_my_vote(p_room text,p_round uuid) returns integer
language plpgsql security definer set search_path='' as $$
declare ans integer;
begin
 if not public.nav2_can_play(p_room) then raise exception 'Acceso cerrado'; end if;
 select v.choice into ans from public.nav2_votes v join public.nav2_state s on s.round_id=v.round_id
 where s.room=p_room and v.round_id=p_round and v.user_id=auth.uid();
 return ans;
end; $$;
create or replace function public.nav2_vote(p_room text,p_round uuid,p_choice integer) returns void
language plpgsql security definer set search_path='' as $$
declare s public.nav2_state%rowtype;
begin
 -- Mismo orden de bloqueo que control: gate, estado.
 perform 1 from public.nav2_gate where id=1 for share;
 if not public.nav2_can_play(p_room) then raise exception 'Acceso cerrado'; end if;
 select * into s from public.nav2_state where room=p_room for update;
 if not found or s.phase<>'open' or s.kind not in ('vote','quiz') or s.round_id is distinct from p_round or (s.deadline is not null and clock_timestamp()>=s.deadline) then raise exception 'Votación cerrada'; end if;
 if p_choice is null or p_choice<0 or p_choice>=jsonb_array_length(s.options) then raise exception 'Opción no válida'; end if;
 insert into public.nav2_votes(round_id,user_id,choice) values(p_round,auth.uid(),p_choice) on conflict do nothing;
 if not found then raise exception 'Ya has respondido'; end if;
 update public.nav2_state set vote_count=vote_count+1,updated_at=now() where room=p_room;
end; $$;
create or replace function public.nav2_control(p_room text,p_action text,p_payload jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare s public.nav2_state%rowtype; r public.nav2_rounds%rowtype; w public.nav2_workspace%rowtype;
 rid uuid; k text; t text; b text; opts jsonb; seconds integer; answer integer; pts integer; tally jsonb; awards jsonb; ranking_data jsonb;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida'; end if;
 perform 1 from public.nav2_gate where id=1 for update;
 select * into s from public.nav2_state where room=p_room for update;
 if p_action in ('enable','disable') then
   if p_room<>'live' then raise exception 'Solo para la sesión real'; end if;
   if p_action='enable' and s.phase<>'idle' then raise exception 'Deja la sesión real en espera antes de abrirla'; end if;
   update public.nav2_gate set is_live=(p_action='enable') where id=1;
 elsif p_action='launch' then
   if s.phase='open' then raise exception 'Cierra primero la prueba actual'; end if;
   k:=p_payload->>'kind'; t:=trim(coalesce(p_payload->>'title','')); b:=coalesce(p_payload->>'body','');
   if k is null or k not in ('vote','quiz','challenge','announcement','draw') or length(t) not between 1 and 200 or length(b)>2000 then raise exception 'Prueba inválida'; end if;
   opts:=case when k in ('vote','quiz') then p_payload->'options' else '[]'::jsonb end;
   if k in ('vote','quiz') then
     if jsonb_typeof(opts) is distinct from 'array' then raise exception 'Opciones inválidas'; end if;
     if jsonb_array_length(opts) not between 2 and 12 or exists(select 1 from jsonb_array_elements(opts) x where jsonb_typeof(x)<>'string' or length(trim(x#>>'{}')) not between 1 and 120) then raise exception 'Introduce de 2 a 12 opciones'; end if;
   end if;
   seconds:=coalesce((p_payload->>'seconds')::integer,0);
   pts:=coalesce((p_payload->>'points')::integer,0);
   if seconds not between 0 and 900 or pts not between 0 and 10000 then raise exception 'Tiempo o puntos inválidos'; end if;
   if k='quiz' then
     answer:=(p_payload->>'correct')::integer;
     if answer is null or answer<0 or answer>=jsonb_array_length(opts) then raise exception 'Respuesta correcta inválida'; end if;
   end if;
   insert into public.nav2_rounds(room,kind,title,body,options,correct,points,game_id,created_by)
     values(p_room,k,t,b,opts,answer,pts,p_payload->>'game_id',auth.uid()) returning id into rid;
   update public.nav2_state set round_id=rid,phase='open',kind=k,title=t,body=b,options=opts,
    deadline=case when seconds=0 then null else clock_timestamp()+make_interval(secs=>seconds) end,
    vote_count=0,results=null,correct=null,ranking=null,alert_id=gen_random_uuid(),updated_at=now() where room=p_room;
 elsif p_action='close' then
   if s.phase<>'open' then raise exception 'No hay prueba abierta'; end if;
   select * into r from public.nav2_rounds where id=s.round_id;
   if s.kind in ('vote','quiz') then
     select jsonb_agg((select count(*) from public.nav2_votes v where v.round_id=s.round_id and v.choice=i) order by i)
       into tally from generate_series(0,jsonb_array_length(s.options)-1) i;
   end if;
   -- Puntos automáticos de quiz: solo asistentes vinculados, una vez al cerrar.
   if r.kind='quiz' and r.points>0 then
     select * into w from public.nav2_workspace where room=p_room for update;
     select coalesce(jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'target','person','target_id',p->>'id','delta',r.points,'reason','Quiz: '||r.title,'at',now(),'round_id',r.id,'team_id',p->>'team_id')),'[]'::jsonb)
     into awards
     from jsonb_array_elements(w.data->'participants') p
     where coalesce((p->>'active')::boolean,true) and exists(select 1 from public.nav2_votes v where v.round_id=r.id and v.choice=r.correct and v.user_id::text=p->>'auth_user_id');
     update public.nav2_workspace set data=jsonb_set(w.data,'{ledger}',(w.data->'ledger')||awards),revision=revision+1,updated_at=now() where room=p_room;
   end if;
   update public.nav2_rounds set closed_at=now(),results=tally where id=s.round_id;
   update public.nav2_state set phase='closed',results=tally,correct=r.correct,updated_at=now() where room=p_room;
 elsif p_action='idle' then
   if s.phase='open' then raise exception 'Cierra primero la prueba'; end if;
   update public.nav2_state set phase='idle',round_id=null,kind=null,title='',body='',options='[]',deadline=null,vote_count=0,results=null,correct=null,ranking=null,alert_id=null,updated_at=now() where room=p_room;
 elsif p_action='repeat_alert' then
   if s.phase<>'open' then raise exception 'No hay prueba abierta'; end if;
   update public.nav2_state set alert_id=gen_random_uuid(),updated_at=now() where room=p_room;
 elsif p_action='ranking' then
   if s.phase='open' then raise exception 'Cierra primero la prueba'; end if;
   ranking_data:=p_payload->'ranking';
   if jsonb_typeof(ranking_data) is distinct from 'array' or octet_length(ranking_data::text)>50000 then raise exception 'Clasificación inválida'; end if;
   update public.nav2_state set phase='ranking',round_id=null,kind=null,title='Clasificación',body='',options='[]',deadline=null,vote_count=0,results=null,correct=null,ranking=ranking_data,alert_id=null,updated_at=now() where room=p_room;
 else raise exception 'Acción desconocida';
 end if;
end; $$;
revoke all on function public.nav2_save(text,bigint,jsonb),public.nav2_my_vote(text,uuid),public.nav2_vote(text,uuid,integer),public.nav2_control(text,text,jsonb) from public,anon;
grant execute on function public.nav2_save(text,bigint,jsonb),public.nav2_my_vote(text,uuid),public.nav2_vote(text,uuid,integer),public.nav2_control(text,text,jsonb) to authenticated;
do $$ declare t text; begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then
  foreach t in array array['nav2_state','nav2_gate','nav2_workspace'] loop
   if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename=t) then
    execute format('alter publication supabase_realtime add table public.%I',t);
   end if;
  end loop;
 end if;
end $$;
commit;
