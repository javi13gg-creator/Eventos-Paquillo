-- Allow administrators to correct attendance on archived plans without affecting other RSVP rows.
begin;
drop policy if exists "Admins insert historical attendance" on public.event_attendance;
create policy "Admins insert historical attendance" on public.event_attendance
for insert to authenticated with check (public.paqui_is_admin() and exists (select 1 from public.group_events e where e.id = event_attendance.event_id and (e.status = 'completed' or (e.status <> 'cancelled' and coalesce(e.event_end_date,e.trip_end_date,e.event_date) < (now() at time zone 'Europe/Madrid')::date))) and status = 'yes');
drop policy if exists "Admins update historical attendance" on public.event_attendance;
create policy "Admins update historical attendance" on public.event_attendance
for update to authenticated using (public.paqui_is_admin() and exists (select 1 from public.group_events e where e.id = event_attendance.event_id and (e.status = 'completed' or (e.status <> 'cancelled' and coalesce(e.event_end_date,e.trip_end_date,e.event_date) < (now() at time zone 'Europe/Madrid')::date)))) with check (public.paqui_is_admin() and exists (select 1 from public.group_events e where e.id = event_attendance.event_id and (e.status = 'completed' or (e.status <> 'cancelled' and coalesce(e.event_end_date,e.trip_end_date,e.event_date) < (now() at time zone 'Europe/Madrid')::date))) and status = 'yes');
drop policy if exists "Admins delete historical attendance" on public.event_attendance;
create policy "Admins delete historical attendance" on public.event_attendance
for delete to authenticated using (public.paqui_is_admin() and exists (select 1 from public.group_events e where e.id = event_attendance.event_id and (e.status = 'completed' or (e.status <> 'cancelled' and coalesce(e.event_end_date,e.trip_end_date,e.event_date) < (now() at time zone 'Europe/Madrid')::date))) and status = 'yes');

create or replace function public.paqui_world_attendance_xp()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare v_user_id uuid;
begin
  if exists (select 1 from public.group_events e where e.id = new.event_id and
    (e.source_key like 'manual-history:%' or (public.paqui_is_admin() and (e.status = 'completed' or (e.status <> 'cancelled' and coalesce(e.event_end_date,e.trip_end_date,e.event_date) < (now() at time zone 'Europe/Madrid')::date))))) then
    return new;
  end if;
  if new.status = 'yes' and (tg_op = 'INSERT' or old.status is distinct from 'yes') then
    select auth_user_id into v_user_id from public.group_members where id = new.member_id and is_active = true;
    perform public.paqui_world_award_xp(v_user_id, 10, 'attendance_confirmed',
      'attendance-yes:' || new.event_id::text || ':' || new.member_id::text);
  end if;
  return new;
end;
$function$;

create or replace function public.paqui_edit_past_attendance(p_event_id uuid,p_add uuid[],p_remove uuid[])
returns void language plpgsql security invoker set search_path = public, pg_temp
as $function$
begin
  if auth.uid() is null or not coalesce(public.paqui_is_admin(),false) then
    raise exception 'Solo administración puede editar asistentes históricos.' using errcode = '42501';
  end if;
  if not exists (select 1 from public.group_events e where e.id=p_event_id and (e.status = 'completed' or (e.status <> 'cancelled' and coalesce(e.event_end_date,e.trip_end_date,e.event_date) < (now() at time zone 'Europe/Madrid')::date))) then
    raise exception 'El plan no está en el histórico.';
  end if;
  if exists (select 1 from unnest(coalesce(p_add,'{}'::uuid[])) as a(id) where not exists
    (select 1 from public.group_members m where m.id=a.id and m.is_active)) then
    raise exception 'Selecciona miembros activos del grupo.';
  end if;
  if coalesce(p_add,'{}'::uuid[]) && coalesce(p_remove,'{}'::uuid[]) then
    raise exception 'No se puede añadir y quitar al mismo asistente.';
  end if;
  delete from public.event_attendance where event_id=p_event_id and status='yes'
    and member_id=any(coalesce(p_remove,'{}'::uuid[]));
  insert into public.event_attendance(event_id,member_id,status,updated_at)
    select p_event_id,id,'yes',now() from (select distinct unnest(coalesce(p_add,'{}'::uuid[])) as id) a
    on conflict(event_id,member_id) do update set status='yes',updated_at=now()
    where event_attendance.status is distinct from 'yes';
end;
$function$;
revoke all on function public.paqui_edit_past_attendance(uuid,uuid[],uuid[]) from public, anon;
grant execute on function public.paqui_edit_past_attendance(uuid,uuid[],uuid[]) to authenticated;
commit;
