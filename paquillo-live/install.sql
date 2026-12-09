-- Paquillo Live v1: independent session engine. No existing game tables modified.
create schema if not exists paqui_live_private;
revoke all on schema paqui_live_private from public, anon, authenticated;
grant usage on schema paqui_live_private to authenticated;
create table if not exists paqui_live_private.sessions (
 id uuid primary key default gen_random_uuid(), scope text not null default 'navidad',
 title text not null, created_at timestamptz not null default now(), owner_id uuid not null,
 status text not null default 'draft' check(status in ('draft','live','finished')), current_round uuid
);
create unique index if not exists paqui_live_one_session on paqui_live_private.sessions(scope) where status='live';
create table if not exists paqui_live_private.rounds (
 id uuid primary key default gen_random_uuid(), session_id uuid not null references paqui_live_private.sessions(id),
 position integer not null, config jsonb not null, phase text not null default 'queued' check(phase in ('queued','open','paused','closed','revealed')),
 ends_at timestamptz, remaining_ms integer, unique(session_id,position)
);
create table if not exists paqui_live_private.participants (
 session_id uuid references paqui_live_private.sessions(id), user_id uuid not null,
 joined_at timestamptz not null default now(), primary key(session_id,user_id)
);
create table if not exists paqui_live_private.answers (
 round_id uuid references paqui_live_private.rounds(id), user_id uuid not null,
 choice integer, answer text, points integer not null default 0, submitted_at timestamptz not null default now(),
 primary key(round_id,user_id)
);
alter table paqui_live_private.rounds add column if not exists results_view text not null default 'top3' check (results_view in ('top3','all'));
alter table paqui_live_private.rounds add column if not exists archived_at timestamptz;
alter table paqui_live_private.sessions enable row level security;
alter table paqui_live_private.rounds enable row level security;
alter table paqui_live_private.participants add column if not exists team text;
alter table paqui_live_private.participants enable row level security;
alter table paqui_live_private.answers enable row level security;
revoke all on all tables in schema paqui_live_private from public,anon,authenticated;
create table if not exists public.paqui_live_signal (scope text primary key, revision bigint not null default 0);
alter table public.paqui_live_signal add column if not exists projected_round uuid;
insert into public.paqui_live_signal(scope) values ('navidad') on conflict do nothing;
alter table public.paqui_live_signal enable row level security;
revoke all on public.paqui_live_signal from public,anon,authenticated;
grant select on public.paqui_live_signal to authenticated;
drop policy if exists paqui_live_signal_read on public.paqui_live_signal;
create policy paqui_live_signal_read on public.paqui_live_signal for select to authenticated using(scope='navidad' and public.nav2_can_play('rehearsal'));
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='paqui_live_signal') then
 alter publication supabase_realtime add table public.paqui_live_signal;
 end if;
end$$;

-- Single source of truth: the current attendance list in the Christmas Central.
-- For compatibility with existing saved options, the nominee key is the member ID
-- when present, otherwise the manual attendee's workspace ID.
create or replace function paqui_live_private.attendees()
returns table(id uuid,name text,avatar text,auth_user_id uuid)
language sql stable security invoker set search_path='' as $$
 select distinct on (coalesce(nullif(p->>'member_id',''),nullif(p->>'id',''))::uuid)
  coalesce(nullif(p->>'member_id',''),nullif(p->>'id',''))::uuid,
  p->>'name',nullif(p->>'avatar',''),nullif(p->>'auth_user_id','')::uuid
 from public.nav2_workspace w cross join lateral jsonb_array_elements(coalesce(w.data->'participants','[]'::jsonb)) p
 where w.room='rehearsal' and coalesce((p->>'active')::boolean,true)
 and coalesce(nullif(p->>'member_id',''),nullif(p->>'id','')) is not null
 order by coalesce(nullif(p->>'member_id',''),nullif(p->>'id',''))::uuid
$$;
revoke all on function paqui_live_private.attendees() from public,anon,authenticated;

create or replace function paqui_live_private.validate_config(c jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare k text:=c->>'kind'; n integer; t integer; o jsonb; mid uuid; correct integer; base integer; bonus integer;
begin
 if k is null or k not in ('quiz','award','poll','text') or length(trim(coalesce(c->>'title',''))) not between 1 and 300 then raise exception 'Pregunta o modalidad no válida'; end if;
 t:=coalesce((c->>'seconds')::integer,30); if t not between 5 and 300 then raise exception 'Duración: entre 5 y 300 segundos'; end if;
 if k='text' then c:=jsonb_set(c,'{options}','[]'::jsonb); else
  if jsonb_typeof(c->'options') is distinct from 'array' then raise exception 'Faltan opciones'; end if;
  n:=jsonb_array_length(c->'options'); if n not between 2 and 30 then raise exception 'Se requieren entre 2 y 30 opciones'; end if;
  for o in select value from jsonb_array_elements(c->'options') loop
   mid:=null;
   if length(trim(coalesce(o->>'label',''))) not between 1 and 150 then raise exception 'Opción no válida'; end if;
   if nullif(o->>'member_id','') is not null then
    mid:=(o->>'member_id')::uuid;
    if k<>'award' and not exists(select 1 from public.group_members where id=mid and is_active) then raise exception 'Nominado no válido'; end if;
   end if;
   if k='award' and (mid is null or not exists(select 1 from paqui_live_private.attendees() a where a.id=mid)) then raise exception 'Selecciona solo personas marcadas como presentes en la Central de los Jefes'; end if;
  end loop;
  if k='award' then
   if (select count(distinct value->>'member_id') from jsonb_array_elements(c->'options'))<>n then raise exception 'Nominados duplicados'; end if;
   select jsonb_set(c,'{options}',jsonb_agg(opt.value||jsonb_build_object('label',a.name,'avatar',a.avatar) order by opt.ord)) into c from jsonb_array_elements(c->'options') with ordinality opt(value,ord) join paqui_live_private.attendees() a on a.id=(opt.value->>'member_id')::uuid;
  end if;
  if (select count(distinct lower(trim(value->>'label'))) from jsonb_array_elements(c->'options'))<>n then raise exception 'Opciones duplicadas'; end if;
 end if;
 if k='quiz' then
  correct:=(c->>'correct')::integer; if correct is null or correct<0 or correct>=n then raise exception 'Selecciona la respuesta correcta'; end if;
  base:=coalesce((c->>'base')::integer,500); bonus:=coalesce((c->>'bonus')::integer,500);
  if base not between 0 and 10000 or bonus not between 0 and 10000 then raise exception 'Puntuación fuera de rango'; end if;
 else c:=c-'correct'; end if;
 if length(coalesce(c->>'media',''))>1500 or (coalesce(c->>'media','')<>'' and c->>'media' not like 'https://%') then raise exception 'Utiliza un enlace HTTPS'; end if;
 return c||jsonb_build_object('seconds',t,'secret',coalesce((c->>'secret')::boolean,true),'no_self',coalesce((c->>'no_self')::boolean,false),'winner_only',coalesce((c->>'winner_only')::boolean,false));
end$$;
revoke all on function paqui_live_private.validate_config(jsonb) from public,anon,authenticated;

create or replace function paqui_live_private.act(a text,p jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); h boolean:=public.navidad_is_host(); s paqui_live_private.sessions%rowtype; r paqui_live_private.rounds%rowtype; c jsonb; rid uuid; sid uuid; idx integer; txt text; pts integer:=0; rem integer; t timestamptz; tied jsonb; maxvotes bigint;
begin
 if u is null or not public.navidad_member() then raise exception 'Acceso no autorizado'; end if;
 if a in ('join','answer') then
  if not public.nav2_can_play('rehearsal') then raise exception 'El evento todavía no está abierto'; end if;
  if not exists(select 1 from paqui_live_private.attendees() a where a.auth_user_id=u) then raise exception 'No estás marcado como presente en la Central de los Jefes'; end if;
 else
  if not h then raise exception 'Solo los Jefes pueden controlar el directo'; end if;
 end if;
 perform 1 from public.paqui_live_signal where scope='navidad' for update;
 t:=clock_timestamp();
 if a='create' then
  txt:=trim(coalesce(p->>'title','')); if length(txt) not between 1 and 150 then raise exception 'Introduce un nombre de sesión'; end if;
  insert into paqui_live_private.sessions(title,owner_id) values(txt,u) returning id into sid;
 else
  if a in ('join','answer') then
   select * into s from paqui_live_private.sessions where scope='navidad' and status='live';
  else
   select * into s from paqui_live_private.sessions where scope='navidad' and id=(p->>'session')::uuid;
  end if;
  if s.id is null then raise exception 'No hay sesión disponible'; end if;
  sid:=s.id;
  if a in ('add','edit','launch_now') then
   if s.status='finished' then raise exception 'Sesión finalizada'; end if;
   c:=paqui_live_private.validate_config(p->'config');
   if a='edit' then
    update paqui_live_private.rounds set config=c where id=(p->>'round')::uuid and session_id=s.id and phase='queued' returning id into rid;
    if rid is null then raise exception 'Solo se pueden editar preguntas pendientes'; end if;
   else
    insert into paqui_live_private.rounds(session_id,position,config) values(s.id,(select coalesce(max(position),0)+1 from paqui_live_private.rounds where session_id=s.id),c) returning id into rid;
   end if;
  end if;
  if a='start' then
   if s.status<>'draft' then raise exception 'La sesión ya se ha iniciado'; end if;
   if exists(select 1 from paqui_live_private.sessions where scope='navidad' and status='live') then raise exception 'Finaliza primero el directo activo'; end if;
   update paqui_live_private.sessions set status='live' where id=s.id;
  elsif a='join' then
   insert into paqui_live_private.participants(session_id,user_id) values(s.id,u) on conflict do nothing;
  elsif a='team' then
   if s.status<>'live' then raise exception 'La sesión debe estar activa'; end if;
   if exists(select 1 from paqui_live_private.rounds where session_id=s.id and phase<>'queued') then raise exception 'Configura los equipos antes de lanzar la primera pregunta'; end if;
   txt:=trim(coalesce(p->>'team','')); if length(txt)>50 then raise exception 'Nombre de equipo demasiado largo'; end if;
   update paqui_live_private.participants set team=nullif(txt,'') where session_id=s.id and user_id=(p->>'user')::uuid;
   if not found then raise exception 'Participante no encontrado'; end if;
  elsif a='hide_tv' then
   update public.paqui_live_signal set projected_round=null where scope='navidad';
  elsif a='archive_round' then
   rid:=(p->>'round')::uuid;
   if exists(select 1 from public.paqui_live_signal where scope='navidad' and projected_round=rid) then
    raise exception 'Retira la pregunta de la TV antes de borrarla del historial';
   end if;
   update paqui_live_private.rounds set archived_at=t
    where id=rid and session_id=s.id and phase in ('closed','revealed') and archived_at is null;
   if not found then raise exception 'Solo se pueden borrar del historial preguntas cerradas o reveladas'; end if;
   update paqui_live_private.sessions set current_round=null where id=s.id and current_round=rid;
  elsif a in ('show_top3','show_all') then
   rid:=(p->>'round')::uuid;
   if s.current_round is distinct from rid or not exists(select 1 from public.paqui_live_signal where scope='navidad' and projected_round=rid) then
    raise exception 'La pregunta en TV ha cambiado';
   end if;
   update paqui_live_private.rounds set results_view=case when a='show_all' then 'all' else 'top3' end
    where id=rid and session_id=s.id and phase='revealed' and archived_at is null
      and config->>'kind'<>'text' and not coalesce((config->>'winner_only')::boolean,false);
   if not found then raise exception 'Esta pregunta no permite cambiar el tipo de resultados'; end if;
  elsif a='recall' then
   if s.status<>'live' then raise exception 'La sesión debe estar activa'; end if;
   if exists(select 1 from paqui_live_private.rounds where id=s.current_round and phase in ('open','paused')) then raise exception 'Cierra la pregunta actual primero'; end if;
   if exists(select 1 from public.nav2_state where room='rehearsal' and phase='open') then raise exception 'Finaliza primero el juego activo de Navidad'; end if;
   rid:=(p->>'round')::uuid;
   if not exists(select 1 from paqui_live_private.rounds where id=rid and session_id=s.id and phase in ('closed','revealed') and archived_at is null) then raise exception 'Pregunta no disponible'; end if;
   update paqui_live_private.sessions set current_round=rid where id=s.id;
   update public.paqui_live_signal set projected_round=rid where scope='navidad';
  elsif a='show_tv' then
   if s.status<>'live' or s.current_round is null then raise exception 'No hay pregunta activa'; end if;
   if exists(select 1 from public.nav2_state where room='rehearsal' and phase='open') then raise exception 'Finaliza primero el juego activo de Navidad'; end if;
   update public.paqui_live_signal set projected_round=s.current_round where scope='navidad';
  elsif a in ('launch','launch_now','close','reveal','pause','resume','extend','answer','finish','tie') then
   if a in ('launch','launch_now') and s.status='draft' then
    if exists(select 1 from paqui_live_private.sessions where scope='navidad' and status='live') then raise exception 'Ya hay otro directo activo. Finalízalo primero'; end if;
    update paqui_live_private.sessions set status='live' where id=s.id; s.status:='live';
   end if;
   if s.status<>'live' then raise exception 'Inicia primero la sesión'; end if;
   select * into r from paqui_live_private.rounds where id=s.current_round and session_id=s.id;
   if a in ('launch','launch_now') then
    if r.id is not null and r.phase not in ('closed','revealed') then raise exception 'Cierra la pregunta anterior antes de lanzar otra'; end if;
    if a='launch' then rid:=(p->>'round')::uuid; end if;
    if exists(select 1 from public.nav2_state where room='rehearsal' and phase='open') then raise exception 'Finaliza primero el juego activo de Navidad'; end if;
    select config into c from paqui_live_private.rounds where id=rid and session_id=s.id and phase='queued';
    if c is null then raise exception 'Pregunta no disponible'; end if;
    c:=paqui_live_private.validate_config(c);
    update paqui_live_private.rounds set config=c,phase='open',ends_at=t+make_interval(secs=>(config->>'seconds')::integer) where id=rid and session_id=s.id and phase='queued';
    if not found then raise exception 'Pregunta no disponible'; end if;
    update paqui_live_private.sessions set current_round=rid where id=s.id;
    update public.paqui_live_signal set projected_round=rid where scope='navidad';
   elsif a='finish' then
    if r.id is not null and r.phase not in ('closed','revealed') then raise exception 'Cierra primero la última pregunta'; end if;
    update paqui_live_private.sessions set status='finished' where id=s.id;
    update public.paqui_live_signal set projected_round=null where scope='navidad';
   else
    if r.id is null then raise exception 'No hay pregunta activa'; end if;
    c:=r.config;
    if a='answer' then
     if (p->>'round')::uuid is distinct from r.id or r.phase<>'open' or t>=r.ends_at then raise exception 'La pregunta ya no admite respuestas'; end if;
     if not exists(select 1 from paqui_live_private.participants where session_id=s.id and user_id=u) then raise exception 'Únete primero al directo'; end if;
     if c->>'kind'='text' then
      txt:=trim(coalesce(p->>'answer','')); if length(txt) not between 1 and 300 then raise exception 'Escribe una respuesta (máximo 300 caracteres)'; end if;
     else
      idx:=(p->>'choice')::integer; if idx is null or idx<0 or idx>=jsonb_array_length(c->'options') then raise exception 'Opción no válida'; end if;
      if (c->>'no_self')::boolean and exists(select 1 from paqui_live_private.attendees() a where a.id=(nullif(c->'options'->idx->>'member_id',''))::uuid and a.auth_user_id=u) then raise exception 'No puedes votarte a ti mismo'; end if;
      if c->>'kind'='quiz' and idx=(c->>'correct')::integer then
       pts:=coalesce((c->>'base')::integer,500)+floor(coalesce((c->>'bonus')::integer,500)*least(1,greatest(0,extract(epoch from r.ends_at-t)/(c->>'seconds')::integer)))::integer;
      end if;
     end if;
     insert into paqui_live_private.answers(round_id,user_id,choice,answer,points) values(r.id,u,idx,txt,pts);
    elsif a='close' and r.phase in ('open','paused') then update paqui_live_private.rounds set phase='closed' where id=r.id;
    elsif a='reveal' and r.phase='closed' then update paqui_live_private.rounds set phase='revealed' where id=r.id;
    elsif a='pause' and r.phase='open' and t<r.ends_at then
     rem:=greatest(0,ceil(extract(epoch from r.ends_at-t)*1000)::integer);
     update paqui_live_private.rounds set phase='paused',remaining_ms=rem where id=r.id;
    elsif a='resume' and r.phase='paused' then update paqui_live_private.rounds set phase='open',ends_at=t+r.remaining_ms*interval '1 millisecond',remaining_ms=null where id=r.id;
    elsif a='extend' and r.phase='open' then update paqui_live_private.rounds set ends_at=greatest(t,r.ends_at)+interval '10 seconds' where id=r.id;
    elsif a='tie' and r.phase='revealed' and c->>'kind' in ('award','poll') then
     select max(n) into maxvotes from (select count(*) n from paqui_live_private.answers where round_id=r.id group by choice) z;
     select jsonb_agg(c->'options'->z.choice order by z.choice) into tied from (select choice from paqui_live_private.answers where round_id=r.id group by choice having count(*)=maxvotes) z;
     if tied is null or jsonb_array_length(tied)<2 then raise exception 'No existe empate en primer lugar'; end if;
     c:=c||jsonb_build_object('title',left('Desempate: '||(c->>'title'),300),'options',tied);
     insert into paqui_live_private.rounds(session_id,position,config) values(s.id,(select coalesce(max(position),0)+1 from paqui_live_private.rounds where session_id=s.id),c) returning id into rid;
    else raise exception 'Acción no permitida en este estado';
    end if;
   end if;
  elsif a not in ('add','edit') then raise exception 'Acción desconocida';
  end if;
 end if;
 update public.paqui_live_signal set revision=revision+1 where scope='navidad';
 return jsonb_build_object('session',sid,'round',rid);
exception when unique_violation then raise exception 'Ya existe una respuesta o sesión activa';
end$$;
revoke all on function paqui_live_private.act(text,jsonb) from public,anon,authenticated;
grant execute on function paqui_live_private.act(text,jsonb) to authenticated;
create or replace function public.paqui_live_act(p_action text,p_payload jsonb default '{}'::jsonb) returns jsonb
language sql security invoker set search_path='' as $$select paqui_live_private.act(p_action,p_payload)$$;
revoke all on function public.paqui_live_act(text,jsonb) from public,anon,authenticated;
grant execute on function public.paqui_live_act(text,jsonb) to authenticated;

create or replace function paqui_live_private.snapshot(requested uuid,host_view boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid(); h boolean:=public.navidad_is_host() and host_view; s paqui_live_private.sessions%rowtype; r paqui_live_private.rounds%rowtype; c jsonb; result jsonb; own jsonb; scores jsonb; counts jsonb; texts jsonb; named jsonb; winners jsonb; people jsonb; bank jsonb; all_sessions jsonb; nominees jsonb; history jsonb; library jsonb; teams jsonb; total bigint;
begin
 if u is null or not public.navidad_member() then raise exception 'Acceso no autorizado'; end if;
 if not public.nav2_can_play('rehearsal') then return jsonb_build_object('locked',true); end if;
 if h then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'status',status) order by created_at desc),'[]') into all_sessions from paqui_live_private.sessions where scope='navidad';
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'name',display_name,'avatar',avatar_url) order by display_name),'[]') into nominees from (select id,name as display_name,avatar as avatar_url from paqui_live_private.attendees()) m;
 end if;
 if h and requested is not null then select * into s from paqui_live_private.sessions where id=requested and scope='navidad';
 else select * into s from paqui_live_private.sessions where scope='navidad' and status in ('live','finished') order by (status='live') desc,created_at desc limit 1; end if;
 result:=jsonb_build_object('host',h,'sessions',all_sessions,'nominees',nominees,'server_now',clock_timestamp(),'session',null,'eligible',exists(select 1 from paqui_live_private.attendees() a where a.auth_user_id=u),'expected_count',(select count(*) from paqui_live_private.attendees()),'projected_round',(select projected_round from public.paqui_live_signal where scope='navidad'));
 if s.id is null then return result; end if;
 select * into r from paqui_live_private.rounds where id=s.current_round and session_id=s.id and archived_at is null;
 -- The server, not a client's timer, checks the deadline. The signal lock
 -- also serializes this transition against answers, pauses and host actions.
 if s.status='live' and r.phase='open' and r.ends_at<=clock_timestamp() then
  perform 1 from public.paqui_live_signal where scope='navidad' for update;
  select ss.* into s from paqui_live_private.sessions ss where ss.id=s.id;
  update paqui_live_private.rounds q set phase='revealed',results_view='top3'
   where q.id=s.current_round and q.session_id=s.id and s.status='live'
     and q.phase='open' and q.ends_at<=clock_timestamp() and q.archived_at is null;
  if found then update public.paqui_live_signal set revision=revision+1 where scope='navidad'; end if;
  select * into r from paqui_live_private.rounds where id=s.current_round and session_id=s.id and archived_at is null;
  result:=result||jsonb_build_object('projected_round',(select projected_round from public.paqui_live_signal where scope='navidad'));
 end if;
 select coalesce(jsonb_agg(jsonb_build_object('name',a.name,'avatar',a.avatar,'team',j.team,'joined',j.user_id is not null,'user',case when h then j.user_id else null end) order by a.name),'[]') into people
 from paqui_live_private.attendees() a left join paqui_live_private.participants j on j.session_id=s.id and j.user_id=a.auth_user_id;
 result:=result||jsonb_build_object('session',jsonb_build_object('id',s.id,'title',s.title,'status',s.status),'people',people,'joined',exists(select 1 from paqui_live_private.participants where session_id=s.id and user_id=u));
 if h then
  select coalesce(jsonb_agg(jsonb_build_object('id',id,'position',position,'phase',phase,'config',config) order by position),'[]') into bank from paqui_live_private.rounds where session_id=s.id and archived_at is null;
  select coalesce(jsonb_agg(jsonb_build_object('title',q.config->>'title','kind',q.config->>'kind','option',o.value->>'label','votes',(select count(*) from paqui_live_private.answers a where a.round_id=q.id and a.choice=o.ord-1)) order by q.position,o.ord),'[]') into history
   from paqui_live_private.rounds q cross join lateral jsonb_array_elements(q.config->'options') with ordinality o(value,ord) where q.session_id=s.id and q.phase='revealed' and q.archived_at is null;
  select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'session_title',ss.title,'config',q.config) order by ss.created_at desc,q.position),'[]') into library from paqui_live_private.rounds q join paqui_live_private.sessions ss on ss.id=q.session_id where ss.scope='navidad' and ss.id<>s.id and q.archived_at is null;
  result:=result||jsonb_build_object('bank',bank,'history',history,'library',library);
 end if;
 if r.id is null then return result; end if;
 c:=r.config;
 select count(*) into total from paqui_live_private.answers where round_id=r.id;
 select jsonb_build_object('choice',choice,'answer',answer) into own from paqui_live_private.answers where round_id=r.id and user_id=u;
 result:=result||jsonb_build_object('round',jsonb_build_object('id',r.id,'phase',r.phase,'ends_at',r.ends_at,'remaining_ms',r.remaining_ms,'results_view',r.results_view,'config',case when r.phase='revealed' then c else c-'correct' end),'own',own,'count',total);
 if r.phase='revealed' then
  select coalesce(jsonb_agg(jsonb_build_object('label',o.value->>'label','votes',(select count(*) from paqui_live_private.answers a where a.round_id=r.id and a.choice=o.ord-1)) order by o.ord),'[]') into counts from jsonb_array_elements(c->'options') with ordinality o(value,ord);
  select coalesce(jsonb_agg(x->>'label'),'[]') into winners from jsonb_array_elements(counts) x where (x->>'votes')::bigint>0 and (x->>'votes')::bigint=(select max((z->>'votes')::bigint) from jsonb_array_elements(counts) z);
  if not (c->>'winner_only')::boolean or c->>'kind'='quiz' then result:=result||jsonb_build_object('counts',counts); end if;
  if c->>'kind' in ('award','poll') then result:=result||jsonb_build_object('winners',winners); end if;
  if c->>'kind'='text' then
   select coalesce(jsonb_agg(a.answer order by a.answer),'[]') into texts from paqui_live_private.answers a where a.round_id=r.id;
   result:=result||jsonb_build_object('texts',texts);
  end if;
  if not (c->>'secret')::boolean and not (c->>'winner_only')::boolean then
   select coalesce(jsonb_agg(jsonb_build_object('name',coalesce(m.display_name,p.username),'answer',coalesce(a.answer,c->'options'->a.choice->>'label')) order by coalesce(m.display_name,p.username)),'[]') into named from paqui_live_private.answers a join public.user_profiles p on p.user_id=a.user_id left join lateral(select display_name from public.group_members where auth_user_id=a.user_id and is_active limit 1)m on true where a.round_id=r.id;
   result:=result||jsonb_build_object('named',named);
  end if;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.points desc,z.name),'[]') into scores from (
   select coalesce(m.display_name,p.username) name,m.avatar_url avatar,sum(a.points) points
   from paqui_live_private.answers a join paqui_live_private.rounds q on q.id=a.round_id join public.user_profiles p on p.user_id=a.user_id
   left join lateral(select display_name,avatar_url from public.group_members where auth_user_id=a.user_id and is_active limit 1)m on true
   where q.session_id=s.id and q.phase='revealed' and q.config->>'kind'='quiz' group by a.user_id,p.username,m.display_name,m.avatar_url) z;
  select coalesce(jsonb_agg(to_jsonb(z) order by z.points desc,z.name),'[]') into teams from (select j.team name,sum(a.points) points from paqui_live_private.answers a join paqui_live_private.rounds q on q.id=a.round_id join paqui_live_private.participants j on j.session_id=q.session_id and j.user_id=a.user_id where q.session_id=s.id and q.phase='revealed' and q.config->>'kind'='quiz' and j.team is not null group by j.team) z;
  result:=result||jsonb_build_object('scores',scores,'teams',teams);
 end if;
 return result;
end$$;
revoke all on function paqui_live_private.snapshot(uuid,boolean) from public,anon,authenticated;
grant execute on function paqui_live_private.snapshot(uuid,boolean) to authenticated;
create or replace function public.paqui_live_state(p_session uuid default null,p_host boolean default false) returns jsonb
language sql security invoker set search_path='' as $$select paqui_live_private.snapshot(p_session,p_host)$$;
revoke all on function public.paqui_live_state(uuid,boolean) from public,anon,authenticated;
grant execute on function public.paqui_live_state(uuid,boolean) to authenticated;

-- Normal Christmas games always take precedence over a Live projection.
create or replace function paqui_live_private.release_for_jj() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.room='rehearsal' and (new.phase is distinct from old.phase or new.round_id is distinct from old.round_id or new.jj_show is distinct from old.jj_show) and (new.phase<>'idle' or new.jj_show is not null) then
  update public.paqui_live_signal set projected_round=null,revision=revision+1 where scope='navidad' and projected_round is not null;
 end if;
 return new;
end$$;
revoke all on function paqui_live_private.release_for_jj() from public,anon,authenticated;
drop trigger if exists paqui_live_release_for_jj on public.nav2_state;
create trigger paqui_live_release_for_jj after update on public.nav2_state for each row execute function paqui_live_private.release_for_jj();
