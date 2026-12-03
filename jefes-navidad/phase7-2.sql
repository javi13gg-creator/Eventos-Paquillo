-- JJ · Estado de salida TV. Opcional: mejora el control rápido de Inicio.
-- Requiere phase7.sql y phase7-1.sql. No cambia rondas ni puntuaciones.
begin;
create table if not exists public.nav72_tv_status(
 room text primary key references public.nav2_state(room),
 status jsonb not null default '{}'::jsonb,
 updated_at timestamptz not null default now()
);
alter table public.nav72_tv_status enable row level security;
revoke all on public.nav72_tv_status from anon,authenticated;
grant select on public.nav72_tv_status to authenticated;
drop policy if exists nav72_tv_status_host on public.nav72_tv_status;
create policy nav72_tv_status_host on public.nav72_tv_status for select to authenticated using(public.navidad_is_host());
create or replace function public.nav72_tv_report(p_room text,p_status jsonb) returns boolean
language plpgsql security definer set search_path='' as $nav72$
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 if p_room is null or p_room not in ('rehearsal','live') or jsonb_typeof(p_status) is distinct from 'object' or octet_length(p_status::text)>4000 then raise exception 'Estado inválido';end if;
 insert into public.nav72_tv_status(room,status,updated_at) values(p_room,p_status,clock_timestamp())
 on conflict(room) do update set status=excluded.status,updated_at=excluded.updated_at;
 return true;
end; $nav72$;
revoke all on function public.nav72_tv_report(text,jsonb) from public,anon;
grant execute on function public.nav72_tv_report(text,jsonb) to authenticated;
create or replace function public.nav72_ready() returns boolean language sql stable set search_path='' as $nav72_ready$select true$nav72_ready$;
revoke all on function public.nav72_ready() from public,anon;
grant execute on function public.nav72_ready() to authenticated;
commit;
