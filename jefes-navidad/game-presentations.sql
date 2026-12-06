-- Keep retired IDs for existing rounds, points and foreign keys, but prevent any
-- host (including an old cached panel) from making them eligible for a new draw.
begin;
alter table public.nav6_session alter column excluded set default array['02','05','10']::text[];
update public.nav6_session
set excluded=excluded
  || case when '02'=any(excluded) then '{}'::text[] else array['02']::text[] end
  || case when '05'=any(excluded) then '{}'::text[] else array['05']::text[] end
  || case when '10'=any(excluded) then '{}'::text[] else array['10']::text[] end,
    revision=revision+1
where not excluded @> array['02','05','10']::text[];

do $retired$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.nav6_session'::regclass and conname='nav6_retired_games_excluded') then
  alter table public.nav6_session add constraint nav6_retired_games_excluded
    check (excluded @> array['02','05','10']::text[]);
 end if;
end;
$retired$;

create or replace function public.nav7_on_round() returns trigger
language plpgsql security definer set search_path='' as $nav7_round$
declare gid text; rule public.nav7_rules%rowtype; a public.nav7_assets%rowtype; presentation boolean;
begin
 if new.phase<>'open' or new.round_id is distinct from old.round_id then
  update public.nav7_output set media_id=gen_random_uuid(),media=null,auto_round=null,media_at=clock_timestamp(),updated_at=now()
  where room=new.room and auto_round is not null and (new.phase<>'open' or auto_round is distinct from new.round_id);
 elsif new.jj_show is distinct from old.jj_show and coalesce(new.jj_show->>'type','') not in ('','official') then
  -- A new clock, image, bracket, etc. replaces the video's frozen last frame.
  update public.nav7_output set media_id=gen_random_uuid(),media=null,auto_round=null,media_at=clock_timestamp(),updated_at=now()
  where room=new.room and auto_round=new.round_id and media @> '{"jj_game_presentation":true}'::jsonb;
 end if;
 if new.phase='open' and new.alert_id is not null and new.alert_id is distinct from old.alert_id then
  select game_id into gid from public.nav2_rounds where id=new.round_id;
  select * into rule from public.nav7_rules where room=new.room and game_key in (coalesce(gid,''),'kind:'||new.kind,'default')
   order by case when game_key=gid then 0 when game_key='kind:'||new.kind then 1 else 2 end limit 1;
  update public.nav7_output set sound_id=new.alert_id,sound_at=clock_timestamp(),sound=public.nav7_tone(coalesce(rule.tone,'classic')),updated_at=now() where room=new.room;
  if new.round_id is distinct from old.round_id and rule.media_id is not null then
   select * into a from public.nav7_assets where id=rule.media_id;
   if found then
    presentation:=gid in ('jj-01','jj-03','jj-04','jj-06','jj-07','jj-08','jj-09')
      and rule.game_key=gid and a.kind='video' and a.source in ('storage','direct');
    update public.nav7_output set media_id=gen_random_uuid(),media_at=clock_timestamp(),
     media=to_jsonb(a)||case when presentation then '{"jj_game_presentation":true}'::jsonb else '{}'::jsonb end,
     auto_round=new.round_id,updated_at=now() where room=new.room;
   end if;
  end if;
 end if;
 return new;
end; $nav7_round$;
revoke all on function public.nav7_on_round() from public,anon,authenticated;
commit;
