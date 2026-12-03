-- JJ · Fase 7.1: DJ persistente Spotify por sala.
-- Requiere phase7.sql. No inicia reproducción ni abre el evento.
begin;
create table if not exists public.nav71_dj(
 room text primary key references public.nav2_state(room),
 playlist_id text not null default '64TQSQoedKLkFK7GzkTiWu' check(playlist_id ~ '^[A-Za-z0-9]{22}$'),
 enabled boolean not null default false,
 auto_pause boolean not null default true,
 revision bigint not null default 0,
 updated_at timestamptz not null default now()
);
insert into public.nav71_dj(room) values('rehearsal'),('live') on conflict(room) do nothing;
alter table public.nav71_dj enable row level security;
revoke all on public.nav71_dj from anon,authenticated;
grant select on public.nav71_dj to authenticated;
drop policy if exists nav71_dj_host on public.nav71_dj;
create policy nav71_dj_host on public.nav71_dj for select to authenticated using(public.navidad_is_host());

create or replace function public.nav71_dj_set(p_room text,p_action text,p_value text default '') returns boolean
language plpgsql security definer set search_path='' as $nav71_set$
declare opened boolean;
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida';end if;
 select is_live into opened from public.nav2_gate where id=1 for share;
 if p_action='playlist' then
  if p_value is null or p_value !~ '^[A-Za-z0-9]{22}$' then raise exception 'Playlist inválida';end if;
  update public.nav71_dj set playlist_id=p_value,enabled=false,revision=revision+1,updated_at=now() where room=p_room;
 elsif p_action='play' then
  if p_room='live' and not opened then raise exception 'Abre primero la sesión real';end if;
  update public.nav71_dj set enabled=true,revision=revision+1,updated_at=now() where room=p_room;
 elsif p_action='pause' then
  update public.nav71_dj set enabled=false,revision=revision+1,updated_at=now() where room=p_room;
 elsif p_action='auto' then
  if p_value is null or p_value not in ('true','false') then raise exception 'Opción inválida';end if;
  update public.nav71_dj set auto_pause=p_value::boolean,revision=revision+1,updated_at=now() where room=p_room;
 else raise exception 'Acción desconocida';
 end if;
 return true;
end; $nav71_set$;
revoke all on function public.nav71_dj_set(text,text,text) from public,anon;
grant execute on function public.nav71_dj_set(text,text,text) to authenticated;
create or replace function public.nav71_dj_gate() returns trigger
language plpgsql security definer set search_path='' as $nav71_gate$
begin
 if old.is_live and not new.is_live then update public.nav71_dj set enabled=false,revision=revision+1,updated_at=now() where room='live';end if;
 return new;
end; $nav71_gate$;
drop trigger if exists nav71_dj_on_gate on public.nav2_gate;
create trigger nav71_dj_on_gate after update of is_live on public.nav2_gate for each row execute function public.nav71_dj_gate();
revoke all on function public.nav71_dj_gate() from public,anon,authenticated;
create or replace function public.nav71_ready() returns boolean language sql stable set search_path='' as $nav71_ready$select true$nav71_ready$;
revoke all on function public.nav71_ready() from public,anon;
grant execute on function public.nav71_ready() to authenticated;
commit;
