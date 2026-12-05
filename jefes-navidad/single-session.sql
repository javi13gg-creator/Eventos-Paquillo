-- JJ: sesión única. Ejecutar DESPUÉS de las fases anteriores.
-- Conserva los datos de la sala que los JJ usan por defecto ('rehearsal').
-- 'live' se conserva como archivo: no hay copias, eliminaciones ni reinicio.
begin;
-- Separar la visibilidad del grupo de la preparación/TV de los Jefes.
drop trigger if exists nav4_disarm_on_close on public.nav2_gate;
drop trigger if exists nav6_pause_closed on public.nav2_gate;
drop trigger if exists nav7_gate_output on public.nav2_gate;
drop trigger if exists nav71_dj_on_gate on public.nav2_gate;
drop trigger if exists nav73_gate_close on public.nav2_gate;
do $close_once$
begin
 if to_regprocedure('public.nav8_single_session_ready()') is null then
  update public.nav2_gate set is_live=false where id=1;
 end if;
end $close_once$;

create or replace function public.nav2_can_play(p_room text) returns boolean
language sql stable security definer set search_path='' as $access$
 select coalesce(p_room='rehearsal' and (public.navidad_is_host() or
  (public.navidad_member() and exists(select 1 from public.nav2_gate where id=1 and is_live))),false);
$access$;
revoke all on function public.nav2_can_play(text) from public,anon;
grant execute on function public.nav2_can_play(text) to authenticated;

-- Preserve the installed version of the control RPC, including its validation,
-- concurrency, votes, and scoring. Change only the gate's room guard and wording.
do $patch$
declare d text; n text;
begin
 d:=pg_get_functiondef('public.nav2_control(text,text,jsonb)'::regprocedure);
 n:=replace(d, 'if p_room<>''live'' then raise exception ''Solo para la sesión real''; end if;',
               'if p_room<>''rehearsal'' then raise exception ''Solo para la sesión única''; end if;');
 if n=d and position('Solo para la sesión única' in d)=0 then
  raise exception 'La versión instalada de nav2_control no coincide: migración cancelada sin cambios';
 end if;
 n:=replace(n,'Deja la sesión real en espera antes de abrirla','Deja la sesión en espera antes de abrirla');
 execute n;
 if to_regprocedure('public.nav3_mission(text,uuid,text,text)') is not null then
  d:=pg_get_functiondef('public.nav3_mission(text,uuid,text,text)'::regprocedure);
  n:=replace(d, 'if p_room=''rehearsal'' and not exists(select 1 from public.navidad_hosts h where h.user_id=p_recipient) then raise exception ''En ensayo solo pueden recibir misiones los Jefes''; end if;',
   'if p_room<>''rehearsal'' then raise exception ''Solo para la sesión única''; end if;');
  if n=d and position('Solo para la sesión única' in d)=0 then
   raise exception 'La versión instalada de nav3_mission no coincide: migración cancelada sin cambios';
  end if;
  execute n;
 end if;
end $patch$;

-- Existing RLS and vote/answer RPCs use nav2_can_play.
create or replace function public.nav8_single_session_ready() returns boolean
language sql stable set search_path='' as $ready$select true$ready$;
revoke all on function public.nav8_single_session_ready() from public,anon;
grant execute on function public.nav8_single_session_ready() to authenticated;
commit;
-- Verify: select public.nav8_single_session_ready();
-- Verify initial closure: select is_live from public.nav2_gate where id=1;
