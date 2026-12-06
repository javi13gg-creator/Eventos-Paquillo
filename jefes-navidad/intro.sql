begin;
create table if not exists public.nav_intro_config (
 singleton boolean primary key default true check(singleton),
 video text not null,
 photo text not null
);
alter table public.nav_intro_config enable row level security;
revoke all on public.nav_intro_config from public, anon, authenticated;

create or replace function public.nav_intro_configure(p_video text default null,p_photo text default null) returns jsonb
language plpgsql security definer set search_path='' as $intro$
declare d public.nav_intro_config%rowtype;
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 select * into d from public.nav_intro_config where singleton;
 if p_video is null and p_photo is null then
  return jsonb_build_object('video',d.video,'photo',d.photo);
 end if;
 p_video:=coalesce(p_video,d.video);p_photo:=coalesce(p_photo,d.photo);
 if p_video is null or p_video !~ '^intro/[0-9a-f-]{36}\.(mp4|webm)$' or not exists(
  select 1 from storage.objects where bucket_id='navidad-media' and name=p_video and metadata->>'mimetype' in ('video/mp4','video/webm')
 ) then raise exception 'Guarda un vídeo MP4 o WebM válido';end if;
 if p_photo is null or p_photo !~ '^intro/[0-9a-f-]{36}\.(jpg|png|webp)$' or not exists(
  select 1 from storage.objects where bucket_id='navidad-media' and name=p_photo and metadata->>'mimetype' in ('image/jpeg','image/png','image/webp')
 ) then raise exception 'Guarda una foto JPG, PNG o WebP válida';end if;
 insert into public.nav_intro_config(singleton,video,photo) values(true,p_video,p_photo)
 on conflict(singleton) do update set video=excluded.video,photo=excluded.photo;
 return jsonb_build_object('video',p_video,'photo',p_photo);
end;$intro$;

create or replace function public.nav_intro_command(p_room text,p_action text,p_token uuid default null) returns uuid
language plpgsql security definer set search_path='' as $intro$
declare d public.nav_intro_config%rowtype; ph text; st text; token uuid:=gen_random_uuid(); opened boolean;
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 if p_room is null or p_room not in ('rehearsal','live') then raise exception 'Sala inválida';end if;
 if p_action='finish' then
  update public.nav7_output set media=media||jsonb_build_object('intro_poster',true),updated_at=now()
  where room=p_room and media_id=p_token and media->>'jj_intro'='true' and coalesce(media->>'intro_poster','false')='false';
  return p_token;
 end if;
 if p_action='stop' then
  update public.nav7_output set media_id=token,media=null,media_at=clock_timestamp(),updated_at=now()
  where room=p_room and media->>'jj_intro'='true';
  return token;
 end if;
 if p_action is distinct from 'play' then raise exception 'Orden de intro inválida';end if;
 select is_live into opened from public.nav2_gate where id=1 for update;
 if p_room='live' and not opened then raise exception 'Abre primero la sesión real';end if;
 select phase into ph from public.nav2_state where room=p_room for update;
 select status into st from public.nav6_session where room=p_room for update;
 if ph='open' or st='playing' then raise exception 'Finaliza primero la prueba activa';end if;
 if exists(select 1 from nav73_private.output where output.room=p_room and output.token is not null) then raise exception 'Retira primero la presentación privada';end if;
 select * into d from public.nav_intro_config where singleton;
 if d.video is null or d.photo is null then raise exception 'Configura antes el vídeo y la foto final';end if;
 update public.nav7_output set media_id=token,media_at=clock_timestamp(),
  media=jsonb_build_object('jj_intro',true,'title','Intro de Los Jefes','kind','video','source','storage','locator',d.video,'photo',d.photo),
  auto_round=null,updated_at=now() where room=p_room;
 if not found then raise exception 'La mesa de sonido no está configurada';end if;
 return token;
end;$intro$;

create or replace function public.nav7_intro_takeover() returns trigger
language plpgsql security definer set search_path='' as $intro$
begin
 if (new.alert_id is distinct from old.alert_id and new.alert_id is not null)
 or new.round_id is distinct from old.round_id
 or (new.phase is distinct from old.phase and new.phase in ('open','ranking'))
 or new.jj_show is distinct from old.jj_show then
  update public.nav7_output set media_id=gen_random_uuid(),media=null,media_at=clock_timestamp(),updated_at=now()
   where room=new.room and media->>'jj_intro'='true';
 end if;
 return new;
end;$intro$;
drop trigger if exists nav7_intro_takeover on public.nav2_state;
create trigger nav7_intro_takeover after update on public.nav2_state for each row execute function public.nav7_intro_takeover();
revoke all on function public.nav7_intro_takeover() from public,anon,authenticated;
revoke all on function public.nav_intro_command(text,text,uuid),public.nav_intro_configure(text,text) from public,anon;
grant execute on function public.nav_intro_command(text,text,uuid),public.nav_intro_configure(text,text) to authenticated;
commit;
