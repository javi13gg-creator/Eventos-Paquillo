-- JJ · Fase 7: mesa de sonido y multimedia independiente.
-- Ejecutar después de phase6.sql y fix-phase6-launch.sql.
begin;
create table if not exists public.nav7_assets(
 id uuid primary key default gen_random_uuid(),
 title text not null check(length(title) between 1 and 120),
 kind text not null check(kind in ('audio','video')),
 source text not null check(source in ('storage','direct','youtube','spotify')),
 locator text not null check(length(locator) between 1 and 2048),
 created_at timestamptz not null default now()
);
create table if not exists public.nav7_rules(
 room text not null references public.nav2_state(room),
 game_key text not null check(length(game_key) between 1 and 150),
 tone text not null default 'classic',
 media_id uuid references public.nav7_assets(id),
 primary key(room,game_key)
);
create table if not exists public.nav7_output(
 room text primary key references public.nav2_state(room),
 sound_id uuid, sound_at timestamptz, sound jsonb,
 media_id uuid, media_at timestamptz, media jsonb,
 auto_round uuid, updated_at timestamptz not null default now()
);
insert into public.nav7_output(room) values('rehearsal'),('live') on conflict do nothing;
alter table public.nav7_assets enable row level security;
alter table public.nav7_rules enable row level security;
alter table public.nav7_output enable row level security;
revoke all on public.nav7_assets,public.nav7_rules,public.nav7_output from anon,authenticated;
grant select on public.nav7_assets,public.nav7_rules,public.nav7_output to authenticated;
drop policy if exists nav7_assets_host on public.nav7_assets;
create policy nav7_assets_host on public.nav7_assets for select to authenticated using(public.navidad_is_host());
drop policy if exists nav7_rules_host on public.nav7_rules;
create policy nav7_rules_host on public.nav7_rules for select to authenticated using(public.navidad_is_host());
drop policy if exists nav7_output_host on public.nav7_output;
create policy nav7_output_host on public.nav7_output for select to authenticated using(public.navidad_is_host());

create or replace function public.nav7_asset_add(p_title text,p_kind text,p_source text,p_locator text) returns uuid
language plpgsql security definer set search_path='' as $nav7_add$
declare aid uuid; mt text;
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ'; end if;
 if p_title is null or length(trim(p_title)) not between 1 and 120 or p_kind is null or p_kind not in ('audio','video') or p_locator is null or length(p_locator) not between 1 and 2048 then raise exception 'Archivo inválido'; end if;
 if p_source='storage' then
  select metadata->>'mimetype' into mt from storage.objects where bucket_id='navidad-media' and name=p_locator;
  if mt is null or split_part(mt,'/',1)<>p_kind then raise exception 'Archivo privado no disponible o de tipo incorrecto';end if;
 elsif p_source='direct' then
  if p_locator !~ '^https://[^[:space:]]+$' then raise exception 'Se requiere una URL HTTPS directa'; end if;
 elsif p_source='youtube' then
  if p_kind<>'video' or p_locator !~ '^[A-Za-z0-9_-]{11}$' then raise exception 'Vídeo YouTube inválido';end if;
 elsif p_source='spotify' then
  if p_kind<>'audio' or p_locator !~ '^(track|album|playlist|episode)/[A-Za-z0-9]{22}$' then raise exception 'Enlace Spotify inválido';end if;
 else raise exception 'Origen inválido';
 end if;
 insert into public.nav7_assets(title,kind,source,locator) values(trim(p_title),p_kind,p_source,p_locator) returning id into aid;
 return aid;
end; $nav7_add$;

create or replace function public.nav7_tone(p_tone text) returns jsonb
language plpgsql stable security definer set search_path='' as $nav7_tone$
declare a public.nav7_assets%rowtype;
begin
 if p_tone in ('classic','fanfare','bells','alarm','drum','mystery','success','silence') then return jsonb_build_object('tone',p_tone);end if;
 if p_tone ~ '^asset:[0-9a-fA-F-]{36}$' then
  select * into a from public.nav7_assets where id=substring(p_tone from 7)::uuid and kind='audio' and source in ('storage','direct');
  if found then return to_jsonb(a);end if;
 end if;
 raise exception 'Tono no disponible';
end; $nav7_tone$;
revoke all on function public.nav7_tone(text) from public,anon,authenticated;

create or replace function public.nav7_rule(p_room text,p_key text,p_tone text,p_media uuid default null) returns boolean
language plpgsql security definer set search_path='' as $nav7_rule$
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 if p_room is null or p_room not in ('live','rehearsal') or p_key is null or length(p_key) not between 1 and 150 then raise exception 'Configuración inválida';end if;
 perform public.nav7_tone(p_tone);
 insert into public.nav7_rules(room,game_key,tone,media_id) values(p_room,p_key,p_tone,p_media)
 on conflict(room,game_key) do update set tone=excluded.tone,media_id=excluded.media_id;
 return true;
end; $nav7_rule$;

create or replace function public.nav7_command(p_room text,p_action text,p_value text default '') returns uuid
language plpgsql security definer set search_path='' as $nav7_cmd$
declare a public.nav7_assets%rowtype; token uuid:=gen_random_uuid(); data jsonb; opened boolean;
begin
 if not public.navidad_is_host() then raise exception 'Solo JJ';end if;
 if p_room is null or p_room not in ('live','rehearsal') then raise exception 'Sala inválida';end if;
 select is_live into opened from public.nav2_gate where id=1 for share;
 if p_room='live' and not opened and p_action not in ('stop','stop_sound') then raise exception 'Abre primero la sesión real';end if;
 if p_action='sound' then
  data:=public.nav7_tone(p_value);
  update public.nav7_output set sound_id=token,sound_at=clock_timestamp(),sound=data,updated_at=now() where room=p_room;
 elsif p_action='stop_sound' then
  update public.nav7_output set sound_id=token,sound_at=clock_timestamp(),sound=jsonb_build_object('tone','silence'),updated_at=now() where room=p_room;
 elsif p_action='play' then
  select * into a from public.nav7_assets where id=p_value::uuid;
  if not found then raise exception 'Archivo no disponible';end if;
  update public.nav7_output set media_id=token,media_at=clock_timestamp(),media=to_jsonb(a),auto_round=null,updated_at=now() where room=p_room;
 elsif p_action='stop' then
  update public.nav7_output set media_id=token,media_at=clock_timestamp(),media=null,auto_round=null,updated_at=now() where room=p_room;
 else raise exception 'Orden desconocida';
 end if;
 return token;
end; $nav7_cmd$;

-- El aviso de cualquier juego, ruleta o prueba de biblioteca usa su regla
-- particular, la de su tipo o la general. El contenido privado no se copia a nav2_state.
create or replace function public.nav7_on_round() returns trigger
language plpgsql security definer set search_path='' as $nav7_round$
declare gid text; rule public.nav7_rules%rowtype; a public.nav7_assets%rowtype;
begin
 if new.phase<>'open' or new.round_id is distinct from old.round_id then
  update public.nav7_output set media_id=gen_random_uuid(),media=null,auto_round=null,media_at=clock_timestamp(),updated_at=now()
  where room=new.room and auto_round is not null and (new.phase<>'open' or auto_round is distinct from new.round_id);
 end if;
 if new.phase='open' and new.alert_id is not null and new.alert_id is distinct from old.alert_id then
  select game_id into gid from public.nav2_rounds where id=new.round_id;
  select * into rule from public.nav7_rules where room=new.room and game_key in (coalesce(gid,''),'kind:'||new.kind,'default')
   order by case when game_key=gid then 0 when game_key='kind:'||new.kind then 1 else 2 end limit 1;
  update public.nav7_output set sound_id=new.alert_id,sound_at=clock_timestamp(),sound=public.nav7_tone(coalesce(rule.tone,'classic')),updated_at=now() where room=new.room;
  if new.round_id is distinct from old.round_id and rule.media_id is not null then
   select * into a from public.nav7_assets where id=rule.media_id;
   if found then update public.nav7_output set media_id=gen_random_uuid(),media_at=clock_timestamp(),media=to_jsonb(a),auto_round=new.round_id,updated_at=now() where room=new.room;end if;
  end if;
 end if;
 return new;
end; $nav7_round$;
drop trigger if exists nav7_round_output on public.nav2_state;
create trigger nav7_round_output after update on public.nav2_state for each row execute function public.nav7_on_round();
revoke all on function public.nav7_on_round() from public,anon,authenticated;

create or replace function public.nav7_gate_closed() returns trigger
language plpgsql security definer set search_path='' as $nav7_gate$
begin
 if old.is_live and not new.is_live then update public.nav7_output set sound_id=gen_random_uuid(),sound_at=clock_timestamp(),sound=jsonb_build_object('tone','silence'),media_id=gen_random_uuid(),media=null,auto_round=null,media_at=clock_timestamp(),updated_at=now() where room='live';end if;
 return new;
end; $nav7_gate$;
drop trigger if exists nav7_gate_output on public.nav2_gate;
create trigger nav7_gate_output after update of is_live on public.nav2_gate for each row execute function public.nav7_gate_closed();
revoke all on function public.nav7_gate_closed() from public,anon,authenticated;
create or replace function public.nav7_ready() returns boolean language sql stable set search_path='' as $nav7_ready$select true$nav7_ready$;
revoke all on function public.nav7_asset_add(text,text,text,text),public.nav7_rule(text,text,text,uuid),public.nav7_command(text,text,text),public.nav7_ready() from public,anon;
grant execute on function public.nav7_asset_add(text,text,text,text),public.nav7_rule(text,text,text,uuid),public.nav7_command(text,text,text),public.nav7_ready() to authenticated;
commit;
