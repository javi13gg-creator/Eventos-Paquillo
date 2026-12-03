-- JJ · FASE 6. Requiere phase4.sql. No abre la sesión real.
begin;
create table if not exists public.nav6_catalog(
 id text primary key, position integer not null, title text not null, instructions text not null
);
insert into public.nav6_catalog values
('01',1,'🌬️ Sopla o fracasa','Mantén un folio pegado a la pared solo soplando, sin tocarlo. Gana la mejor marca de tiempo.'),
('02',2,'👏 Satisfaction Challenge','Grabad externamente el reto de las palmadas. JJ otorgan 1 punto por participar y grabar, y 1 adicional por hacerlo bien.'),
('03',3,'🤫 Teléfono escacharrado: edición mímica','Inventad una acción o frase y transmitidla por mímica de persona a persona. La última interpreta el mensaje original.'),
('04',4,'🪑 ¡Que no coincidan!','De pie, contad desde 1 hasta el número de asistentes. Cada persona dice un número y se sienta. Si coinciden dos voces, reiniciad.'),
('05',5,'🔥 Frío, caliente… ¡y ridículo!','Una persona intenta descubrir una acción secreta. El resto solo puede indicar frío, templado, caliente o muy caliente.'),
('06',6,'✊ Relevos de piedra, papel o tijera','Cuatro equipos, dos semifinales y una final. En el circuito, quien gana piedra, papel o tijera continúa; quien pierde da paso a su relevo. Retos voluntarios.'),
('07',7,'🧠 Prohibido decir la verdad','Responde incorrectamente a preguntas sencillas. Pierdes si dices la verdad, tardas demasiado o repites respuesta. JJ juzgan los errores.'),
('08',8,'🔴 El juego de las manchitas','Adivinad qué aparece en las imágenes preparadas por JJ a medida que se descubren.'),
('09',9,'🎂 ¿Pero tú cuándo naciste?','Adivina el cumpleaños de la persona de al lado. JJ calculan la proximidad; las penalizaciones son simbólicas y voluntarias.'),
('10',10,'🔄 Navidad al revés','Grabad una frase, escuchad la onda de sonido invertida y adivinadla o imitadla para volver a invertirla.')
on conflict(id) do nothing;
create table if not exists public.nav6_session(
 room text primary key references public.nav2_state(room),
 mode text not null default 'fixed' check(mode in ('fixed','random')),
 min_seconds integer not null default 600, max_seconds integer not null default 600,
 status text not null default 'stopped' check(status in ('stopped','running','paused','playing','finished')),
 deadline timestamptz, remaining integer, duration integer,
 active_game text references public.nav6_catalog(id), active_round uuid references public.nav2_rounds(id),
 completed text[] not null default '{}', excluded text[] not null default '{}',
 game_order text[] not null default array['01','02','03','04','05','06','07','08','09','10'],
 cycle integer not null default 1,
 private_data jsonb not null default '{}', revision bigint not null default 0
);
insert into public.nav6_session(room) values('rehearsal'),('live') on conflict do nothing;
alter table public.nav6_catalog enable row level security;
alter table public.nav6_session enable row level security;
revoke all on public.nav6_catalog,public.nav6_session from anon,authenticated;
grant select on public.nav6_catalog,public.nav6_session to authenticated;
drop policy if exists nav6_catalog_host on public.nav6_catalog;
create policy nav6_catalog_host on public.nav6_catalog for select to authenticated using(public.navidad_is_host());
drop policy if exists nav6_session_host on public.nav6_session;
create policy nav6_session_host on public.nav6_session for select to authenticated using(public.navidad_is_host());
-- Solo datos que JJ hayan elegido proyectar. Nunca private_data.
alter table public.nav2_state add column if not exists jj_show jsonb;
create or replace function public.nav6_timer_reset(p_room text) returns void
language plpgsql security definer set search_path='' as $jj_reset$
declare n integer;
begin
 select min_seconds+floor(random()*(max_seconds-min_seconds+1))::integer into n from public.nav6_session where room=p_room;
 update public.nav6_session set status='running',duration=n,deadline=clock_timestamp()+make_interval(secs=>n),remaining=null,active_game=null,active_round=null,revision=revision+1 where room=p_room;
end; $jj_reset$;
revoke all on function public.nav6_timer_reset(text) from public,anon,authenticated;

create or replace function public.nav6_control(p_room text,p_action text,p jsonb default '{}') returns boolean
language plpgsql security definer set search_path='' as $jj_control$
declare s public.nav6_session%rowtype; t public.nav2_state%rowtype; g public.nav6_catalog%rowtype; opened boolean; gid text; n integer; lo integer; hi integer; ord text[]; done text[]; candidates text[];
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ'; end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida'; end if;
 select is_live into opened from public.nav2_gate where id=1 for update;
 select * into t from public.nav2_state where room=p_room for update;
 select * into s from public.nav6_session where room=p_room for update;
 if p_action='configure' then
  lo:=(p->>'min')::integer; hi:=(p->>'max')::integer;
  if lo is null or hi is null or lo<10 or hi>14400 or hi<lo then raise exception 'Intervalo inválido (10 segundos a 4 horas)'; end if;
  update public.nav6_session set min_seconds=lo,max_seconds=hi,mode=case when lo=hi then 'fixed' else 'random' end,revision=revision+1 where room=p_room;
 elsif p_action='start' or p_action='restart' then
  if t.phase='open' or s.status='playing' then raise exception 'Finaliza la prueba actual'; end if;
  if p_room='live' and not opened then raise exception 'Abre primero el acceso de la cena real'; end if;
  if t.phase<>'idle' then perform public.nav2_control(p_room,'idle'); end if;
  update public.nav4_armed set armed=false where room=p_room;
  perform public.nav6_timer_reset(p_room);
 elsif p_action='pause' then
  if s.status<>'running' then return false; end if;
  update public.nav6_session set status='paused',remaining=greatest(0,ceil(extract(epoch from s.deadline-clock_timestamp()))::integer),deadline=null,revision=revision+1 where room=p_room;
 elsif p_action='resume' then
  if s.status<>'paused' then return false; end if;
  update public.nav6_session set status='running',deadline=clock_timestamp()+make_interval(secs=>coalesce(s.remaining,0)),remaining=null,revision=revision+1 where room=p_room;
 elsif p_action='stop' then
  if s.status='playing' then raise exception 'Finaliza primero el juego'; end if;
  update public.nav6_session set status='finished',deadline=null,remaining=null,revision=revision+1 where room=p_room;
 elsif p_action in ('launch','tick') then
  if p_action='tick' and (s.status<>'running' or s.deadline>clock_timestamp() or t.phase<>'idle' or (p_room='live' and not opened)) then return false; end if;
  if s.status='playing' or t.phase='open' then raise exception 'Finaliza el juego actual'; end if;
  if p_room='live' and not opened then raise exception 'Evento cerrado'; end if;
  if p_room='live' and s.status in ('stopped','finished') then raise exception 'Pulsa Comenzar la Navidad primero'; end if;
  gid:=nullif(p->>'id',''); done:=s.completed;
  if gid is null then
   select array_agg(x order by pos) into candidates from unnest(s.game_order) with ordinality as q(x,pos) where not(x=any(s.excluded)) and not(x=any(done));
   select x into gid from unnest(candidates) x order by random() limit 1;
   if gid is null then
    select array_agg(x order by pos) into candidates from unnest(s.game_order) with ordinality as q(x,pos) where not(x=any(s.excluded));
    select x into gid from unnest(candidates) x order by random() limit 1;
    if gid is null then
     if p_action='tick' then update public.nav6_session set status='paused',remaining=0,deadline=null,revision=revision+1 where room=p_room;return false;end if;
     raise exception 'No hay juegos activos';
    end if;
    done:='{}'; s.cycle:=s.cycle+1;
   end if;
  end if;
  select * into g from public.nav6_catalog where id=gid;
  if not found or gid=any(s.excluded) then raise exception 'Juego no disponible'; end if;
  perform public.nav4_launch(p_room,jsonb_build_object('kind','challenge','title',g.title,'body',coalesce(s.private_data->'instructions'->>gid,g.instructions),'seconds',0,'points',0,'game_id','jj-'||gid));
  select * into t from public.nav2_state where room=p_room;
  update public.nav4_armed set armed=false where room=p_room;
  update public.nav6_session set status='playing',active_game=gid,active_round=t.round_id,completed=done,cycle=s.cycle,deadline=null,remaining=null,revision=revision+1 where room=p_room;
  update public.nav2_state set jj_show=jsonb_build_object('type','official','id',gid,'roulette',p_action='tick' or nullif(p->>'id','') is null,'candidates',coalesce(candidates,array[gid]),'at',clock_timestamp()) where room=p_room;
 elsif p_action='finish' then
  if s.status<>'playing' then raise exception 'No hay juego oficial activo'; end if;
  if t.round_id is distinct from s.active_round then
   if t.phase='open' then raise exception 'Hay otra prueba abierta'; end if;
  elsif t.phase='open' then perform public.nav2_control(p_room,'close'); end if;
  if t.phase='open' and t.round_id is distinct from s.active_round then raise exception 'Otra prueba activa'; end if;
  perform public.nav2_control(p_room,'idle');
  update public.nav6_session set completed=array(select distinct x from unnest(s.completed||array[s.active_game]) x),revision=revision+1 where room=p_room;
  perform public.nav6_timer_reset(p_room);
  update public.nav2_state set jj_show=null where room=p_room;
 elsif p_action='toggle' or p_action='mark' then
  gid:=p->>'id'; if not exists(select 1 from public.nav6_catalog where id=gid) then raise exception 'Juego inválido'; end if;
  if gid=s.active_game then raise exception 'Juego activo'; end if;
  if p_action='toggle' then update public.nav6_session set excluded=case when gid=any(s.excluded) then array_remove(s.excluded,gid) else array_append(s.excluded,gid) end,revision=revision+1 where room=p_room;
  else update public.nav6_session set completed=case when gid=any(s.completed) then array_remove(s.completed,gid) else array_append(s.completed,gid) end,revision=revision+1 where room=p_room; end if;
 elsif p_action='order' then
  select array_agg(value order by position) into ord from jsonb_array_elements_text(p->'order') with ordinality as x(value,position);
  if cardinality(ord)<>10 or (select count(distinct x) from unnest(ord) x)<>10 or exists(select 1 from unnest(ord) x where not exists(select 1 from public.nav6_catalog c where c.id=x)) then raise exception 'Orden inválido'; end if;
  update public.nav6_session set game_order=ord,revision=revision+1 where room=p_room;
 elsif p_action='save' then
  if (p->>'revision')::bigint is distinct from s.revision then raise exception 'Otro Jefe ha cambiado los datos; actualiza'; end if;
  if jsonb_typeof(p->'data') is distinct from 'object' or octet_length((p->'data')::text)>750000 then raise exception 'Datos inválidos'; end if;
  update public.nav6_session set private_data=p->'data',revision=revision+1 where room=p_room;
 elsif p_action='project' then
  if s.status<>'playing' or t.round_id is distinct from s.active_round or t.phase<>'open' then raise exception 'No hay juego oficial abierto'; end if;
  if jsonb_typeof(p->'show') is distinct from 'object' or octet_length((p->'show')::text)>30000 or coalesce(p->'show'->>'type','') not in ('text','timer','bracket','image','audio','official') then raise exception 'Proyección inválida'; end if;
  update public.nav2_state set jj_show=p->'show',updated_at=now() where room=p_room;
 else raise exception 'Acción desconocida';
 end if;
 return true;
end; $jj_control$;
-- Evitar que el contenido de un juego se arrastre a una ronda de fases anteriores.
create or replace function public.nav6_clear_show() returns trigger language plpgsql set search_path='' as $jj_clear$
begin
 if new.round_id is distinct from old.round_id then new.jj_show=null; end if;
 return new;
end; $jj_clear$;
drop trigger if exists nav6_clear_show on public.nav2_state;
create trigger nav6_clear_show before update on public.nav2_state for each row execute function public.nav6_clear_show();
-- Impedir que la agenda antigua interrumpa el temporizador oficial.
create or replace function public.nav6_guard_agenda() returns trigger language plpgsql security definer set search_path='' as $jj_agenda$
begin
 if new.armed and exists(select 1 from public.nav6_session where room=new.room and status in ('running','paused','playing')) then raise exception 'Detén la celebración oficial antes de armar la agenda'; end if;
 return new;
end; $jj_agenda$;
drop trigger if exists nav6_guard_agenda on public.nav4_armed;
create trigger nav6_guard_agenda before update of armed on public.nav4_armed for each row execute function public.nav6_guard_agenda();
create or replace function public.nav6_pause_closed() returns trigger language plpgsql security definer set search_path='' as $jj_gate$
begin
 if old.is_live and not new.is_live then update public.nav6_session set status='paused',remaining=greatest(0,ceil(extract(epoch from deadline-clock_timestamp()))::integer),deadline=null,revision=revision+1 where room='live' and status='running'; end if;
 return new;
end; $jj_gate$;
drop trigger if exists nav6_pause_closed on public.nav2_gate;
create trigger nav6_pause_closed after update of is_live on public.nav2_gate for each row execute function public.nav6_pause_closed();
revoke all on function public.nav6_guard_agenda(),public.nav6_pause_closed() from public,anon,authenticated;
create or replace function public.nav6_ready() returns boolean language sql stable set search_path='' as $jj_ready$select true$jj_ready$;
revoke all on function public.nav6_control(text,text,jsonb),public.nav6_ready() from public,anon;
grant execute on function public.nav6_control(text,text,jsonb),public.nav6_ready() to authenticated;
commit;
