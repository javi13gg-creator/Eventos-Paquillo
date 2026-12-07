-- Optional Spotify Connect command bridge. It never writes rounds or starts playback.
begin;
alter table public.nav71_dj add column if not exists skip_token uuid;
alter table public.nav71_dj add column if not exists skip_at timestamptz;
create or replace function public.nav74_spotify_skip(p_room text,p_token uuid default null) returns boolean
language plpgsql security definer set search_path='' as $f$
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida';end if;
 if p_room='live' and not exists(select 1 from public.nav2_gate where id=1 and is_live) then raise exception 'Evento cerrado';end if;
 if p_token is null then
  if not exists(select 1 from public.nav72_tv_status where room=p_room and updated_at>clock_timestamp()-interval '10 seconds' and status @> '{"dj_can_skip":true}'::jsonb) then
   raise exception 'Spotify Connect no confirma una salida que esté sonando';
  end if;
  update public.nav71_dj set skip_token=gen_random_uuid(),skip_at=clock_timestamp()
  where room=p_room and enabled and (skip_token is null or skip_at<clock_timestamp()-interval '8 seconds');
 else
  update public.nav71_dj set skip_token=null,skip_at=null
  where room=p_room and enabled and skip_token=p_token and skip_at>=clock_timestamp()-interval '8 seconds';
 end if;
 return found;
end;
$f$;
revoke all on function public.nav74_spotify_skip(text,uuid) from public,anon;
grant execute on function public.nav74_spotify_skip(text,uuid) to authenticated;
commit;
