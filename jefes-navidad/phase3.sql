-- LOS JEFES · FASE 3. Ejecutar después de phase2.sql.
begin;
-- Ampliar el catálogo sin alterar rondas existentes.
alter table public.nav2_rounds drop constraint if exists nav2_rounds_kind_check;
alter table public.nav2_rounds add constraint nav2_rounds_kind_check check(kind in ('vote','quiz','challenge','announcement','draw','text','buzzer'));
-- Fecha de inicio real para la barra de progreso también tras reconectar.
alter table public.nav2_state add column if not exists started_at timestamptz;
create or replace function public.nav3_set_started() returns trigger
language plpgsql set search_path='' as $nav3_1$
begin
 if new.round_id is distinct from old.round_id then
   new.started_at:=case when new.round_id is null then null else clock_timestamp() end;
 end if;
 return new;
end; $nav3_1$;
drop trigger if exists nav3_started on public.nav2_state;
create trigger nav3_started before update on public.nav2_state for each row execute function public.nav3_set_started();
update public.nav2_state s set started_at=r.started_at from public.nav2_rounds r where s.round_id=r.id and s.started_at is null;
create table if not exists public.nav3_answers(
 round_id uuid not null references public.nav2_rounds(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null, answer text not null default '',
 received_at timestamptz not null default clock_timestamp(),
 primary key(round_id,user_id)
);
create table if not exists public.nav3_missions(
 id uuid primary key default gen_random_uuid(),
 room text not null check(room in ('rehearsal','live')),
 recipient uuid not null references auth.users(id) on delete cascade,
 title text not null, body text not null,
 status text not null default 'assigned' check(status in ('assigned','completed','cancelled')),
 assigned_at timestamptz not null default now(), completed_at timestamptz
);
alter table public.nav3_answers enable row level security;
alter table public.nav3_missions enable row level security;
revoke all on public.nav3_answers,public.nav3_missions from anon,authenticated;
grant select on public.nav3_answers,public.nav3_missions to authenticated;
drop policy if exists nav3_answers_host on public.nav3_answers;
create policy nav3_answers_host on public.nav3_answers for select to authenticated using(public.navidad_is_host());
drop policy if exists nav3_missions_read on public.nav3_missions;
create policy nav3_missions_read on public.nav3_missions for select to authenticated using(public.navidad_is_host() or (recipient=auth.uid() and public.nav2_can_play(room)));

create or replace function public.nav3_my_answer(p_room text,p_round uuid) returns jsonb
language plpgsql security definer set search_path='' as $nav3_2$
declare a jsonb;
begin
 if not public.nav2_can_play(p_room) then raise exception 'Acceso cerrado'; end if;
 select jsonb_build_object('answer',v.answer,'received_at',v.received_at) into a
 from public.nav3_answers v join public.nav2_state s on s.round_id=v.round_id
 where s.room=p_room and v.round_id=p_round and v.user_id=auth.uid();
 return a;
end; $nav3_2$;
create or replace function public.nav3_submit(p_room text,p_round uuid,p_answer text default '') returns jsonb
language plpgsql security definer set search_path='' as $nav3_3$
declare s public.nav2_state%rowtype; n text; a text; ts timestamptz;
begin
 perform 1 from public.nav2_gate where id=1 for share;
 if not public.nav2_can_play(p_room) then raise exception 'Acceso cerrado'; end if;
 select * into s from public.nav2_state where room=p_room for update;
 if not found or s.phase<>'open' or s.kind not in ('text','buzzer') or s.round_id is distinct from p_round or (s.deadline is not null and clock_timestamp()>=s.deadline) then raise exception 'Prueba cerrada'; end if;
 if s.kind='buzzer' and s.vote_count>0 then raise exception 'Alguien se ha adelantado'; end if;
 a:=case when s.kind='text' then trim(coalesce(p_answer,'')) else '' end;
 if s.kind='text' and length(a) not between 1 and 300 then raise exception 'Escribe entre 1 y 300 caracteres'; end if;
 select m.display_name into n from public.group_members m where m.auth_user_id=auth.uid() and m.is_active=true limit 1;
 if n is null then select p.username into n from public.user_profiles p where p.user_id=auth.uid(); end if;
 ts:=clock_timestamp();
 insert into public.nav3_answers(round_id,user_id,display_name,answer,received_at) values(p_round,auth.uid(),coalesce(n,'Paquillo'),a,ts) on conflict do nothing;
 if not found then raise exception 'Ya has respondido'; end if;
 update public.nav2_state set vote_count=vote_count+1,updated_at=now() where room=p_room;
 return jsonb_build_object('answer',a,'received_at',ts);
end; $nav3_3$;

create or replace function public.nav3_control(p_room text,p_action text,p_payload jsonb default '{}'::jsonb) returns void
language plpgsql security definer set search_path='' as $nav3_4$
declare s public.nav2_state%rowtype; rid uuid; k text; t text; b text; secs integer; result jsonb;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida'; end if;
 -- El mismo orden de bloqueo que fase 2 y los envíos.
 perform 1 from public.nav2_gate where id=1 for update;
 select * into s from public.nav2_state where room=p_room for update;
 if p_action='launch' then
   k:=p_payload->>'kind';
   if k is null or k not in ('text','buzzer') then raise exception 'Tipo inválido'; end if;
   if s.phase='open' then raise exception 'Cierra primero la prueba actual'; end if;
   t:=trim(coalesce(p_payload->>'title','')); b:=coalesce(p_payload->>'body',''); secs:=coalesce((p_payload->>'seconds')::integer,0);
   if length(t) not between 1 and 200 or length(b)>2000 or secs not between 0 and 900 then raise exception 'Prueba inválida'; end if;
   insert into public.nav2_rounds(room,kind,title,body,options,points,game_id,created_by) values(p_room,k,t,b,'[]',0,p_payload->>'game_id',auth.uid()) returning id into rid;
   update public.nav2_state set round_id=rid,phase='open',kind=k,title=t,body=b,options='[]',deadline=case when secs=0 then null else clock_timestamp()+make_interval(secs=>secs) end,vote_count=0,results=null,correct=null,ranking=null,alert_id=gen_random_uuid(),updated_at=now() where room=p_room;
 elsif p_action='close' then
   if s.phase<>'open' or s.kind not in ('text','buzzer') then raise exception 'No hay una prueba interactiva abierta'; end if;
   if s.kind='buzzer' then
     select coalesce(jsonb_agg(a.display_name order by a.received_at),'[]') into result from public.nav3_answers a where a.round_id=s.round_id;
   else result:='[]'; end if;
   update public.nav2_rounds set closed_at=now(),results=result where id=s.round_id;
   update public.nav2_state set phase='closed',results=result,updated_at=now() where room=p_room;
 elsif p_action='reveal_text' then
   if s.phase<>'closed' or s.kind<>'text' then raise exception 'Cierra primero la prueba escrita'; end if;
   select jsonb_build_array(a.answer) into result from public.nav3_answers a where a.round_id=s.round_id and a.user_id=(p_payload->>'user_id')::uuid;
   if result is null then raise exception 'Respuesta no encontrada'; end if;
   update public.nav2_state set results=result,updated_at=now() where room=p_room;
   -- La respuesta elegida queda en el historial privado de la ronda.
   update public.nav2_rounds set results=result where id=s.round_id;
 else raise exception 'Acción desconocida';
 end if;
end; $nav3_4$;
create or replace function public.nav3_mission(p_room text,p_recipient uuid,p_title text,p_body text) returns uuid
language plpgsql security definer set search_path='' as $nav3_5$
declare rid uuid;
begin
 if not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_room is null or p_room not in ('rehearsal','live') or length(trim(coalesce(p_title,''))) not between 1 and 120 or length(trim(coalesce(p_body,''))) not between 1 and 1000 then raise exception 'Misión inválida'; end if;
 if not exists(select 1 from public.user_profiles p where p.user_id=p_recipient) then raise exception 'Destinatario inválido'; end if;
 if p_room='rehearsal' and not exists(select 1 from public.navidad_hosts h where h.user_id=p_recipient) then raise exception 'En ensayo solo pueden recibir misiones los Jefes'; end if;
 insert into public.nav3_missions(room,recipient,title,body) values(p_room,p_recipient,trim(p_title),trim(p_body)) returning id into rid;
 return rid;
end; $nav3_5$;
create or replace function public.nav3_mission_status(p_id uuid,p_status text) returns void
language plpgsql security definer set search_path='' as $nav3_6$
declare m public.nav3_missions%rowtype;
begin
 perform 1 from public.nav2_gate where id=1 for share;
 select * into m from public.nav3_missions where id=p_id for update;
 if not found then raise exception 'Misión no disponible'; end if;
 if p_status not in ('completed','cancelled') or p_status is null or m.status<>'assigned' then raise exception 'Estado inválido'; end if;
 if not public.navidad_is_host() and not (m.recipient=auth.uid() and public.nav2_can_play(m.room) and p_status='completed') then raise exception 'Acceso cerrado'; end if;
 update public.nav3_missions set status=p_status,completed_at=now() where id=p_id;
end; $nav3_6$;
create or replace function public.nav3_ready() returns boolean language sql stable set search_path='' as $nav3_7$select true$nav3_7$;
revoke all on function public.nav3_my_answer(text,uuid),public.nav3_submit(text,uuid,text),public.nav3_control(text,text,jsonb),public.nav3_mission(text,uuid,text,text),public.nav3_mission_status(uuid,text),public.nav3_ready() from public,anon;
grant execute on function public.nav3_my_answer(text,uuid),public.nav3_submit(text,uuid,text),public.nav3_control(text,text,jsonb),public.nav3_mission(text,uuid,text,text),public.nav3_mission_status(uuid,text),public.nav3_ready() to authenticated;
do $nav3_8$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='nav3_missions') then
   alter publication supabase_realtime add table public.nav3_missions;
 end if;
end $nav3_8$;
commit;
