-- Registro retrospectivo de planes: exclusivo de administración.
begin;
drop policy if exists "Admins insert historical attendance" on public.event_attendance;
create policy "Admins insert historical attendance" on public.event_attendance
for insert to authenticated with check (
  public.paqui_is_admin() and status = 'yes' and exists (
    select 1 from public.group_events e
    where e.id = event_id and e.status = 'completed' and e.source_key like 'manual-history:%'
  )
);

-- No generar recompensas del juego por registrar retrospectivamente asistencias.
create or replace function public.paqui_world_attendance_xp()
returns trigger language plpgsql security definer set search_path to 'public'
as $function$
declare v_user_id uuid;
begin
  if exists (select 1 from public.group_events e where e.id = new.event_id and e.source_key like 'manual-history:%') then
    return new;
  end if;
  if new.status = 'yes' and (tg_op = 'INSERT' or old.status is distinct from 'yes') then
    select auth_user_id into v_user_id
    from public.group_members where id = new.member_id and is_active = true;
    perform public.paqui_world_award_xp(
      v_user_id, 10, 'attendance_confirmed',
      'attendance-yes:' || new.event_id::text || ':' || new.member_id::text
    );
  end if;
  return new;
end;
$function$;

create or replace function public.paqui_create_past_event(p_event jsonb, p_organizers uuid[], p_attendees uuid[])
returns uuid language plpgsql security invoker set search_path = public, pg_temp
as $function$
declare
  v_id uuid;
  v_date date := nullif(p_event->>'event_date','')::date;
  v_end date := nullif(p_event->>'event_end_date','')::date;
  v_time time := nullif(p_event->>'event_time','')::time;
  v_end_time time := nullif(p_event->>'event_end_time','')::time;
  v_today date := (now() at time zone 'Europe/Madrid')::date;
  v_title text := trim(coalesce(p_event->>'title',''));
begin
  if auth.uid() is null or not coalesce(public.paqui_is_admin(),false) then
    raise exception 'Solo administración puede registrar planes pasados.' using errcode = '42501';
  end if;
  if v_title = '' or length(v_title) > 140 then raise exception 'Indica un título válido.'; end if;
  if v_date is null or v_date > v_today or (v_end is not null and (v_end < v_date or v_end > v_today)) then
    raise exception 'Indica fechas válidas, no posteriores a hoy.';
  end if;
  if v_end_time is not null and (v_time is null or (coalesce(v_end,v_date)=v_date and v_end_time<=v_time)) then
    raise exception 'Revisa la hora de finalización.';
  end if;
  if exists (
    select 1 from unnest(coalesce(p_organizers,'{}'::uuid[]) || coalesce(p_attendees,'{}'::uuid[])) as ids(member_id)
    where not exists (select 1 from public.group_members m where m.id = ids.member_id and m.is_active)
  ) then raise exception 'Selecciona miembros activos del grupo.'; end if;
  insert into public.group_events (source_key,title,description,event_date,event_time,event_end_date,event_end_time,place,map_url,photos_url,poster_url,status,created_by,category)
  values ('manual-history:' || gen_random_uuid()::text,v_title,nullif(trim(p_event->>'description'),''),v_date,v_time,v_end,v_end_time,
    nullif(trim(p_event->>'place'),''),nullif(trim(p_event->>'map_url'),''),nullif(trim(p_event->>'photos_url'),''),
    nullif(trim(p_event->>'poster_url'),''),'completed',auth.uid(),'plan')
  returning id into v_id;
  insert into public.event_organizers(event_id,member_id)
    select v_id, member_id from (select distinct unnest(coalesce(p_organizers,'{}'::uuid[])) as member_id) s;
  insert into public.event_attendance(event_id,member_id,status)
    select v_id, member_id,'yes' from (select distinct unnest(coalesce(p_attendees,'{}'::uuid[])) as member_id) s;
  return v_id;
end;
$function$;
revoke all on function public.paqui_create_past_event(jsonb,uuid[],uuid[]) from public, anon;
grant execute on function public.paqui_create_past_event(jsonb,uuid[],uuid[]) to authenticated;
commit;
