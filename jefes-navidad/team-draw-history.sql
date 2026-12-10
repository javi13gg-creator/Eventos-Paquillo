-- Install after team-draw.sql. Saved projections are separate from assigned teams.
begin;

create table if not exists nav76_private.saved_draws(
 round_id uuid primary key references public.nav2_rounds(id) on delete cascade,
 drawn_at timestamptz not null,
 snapshot jsonb
);
alter table nav76_private.saved_draws enable row level security;
revoke all on nav76_private.saved_draws from public,anon,authenticated;

create or replace function nav76_private.capture_draw()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.room='rehearsal' and new.phase='closed' and new.kind='draw'
   and new.jj_show->>'type'='team_draw' and new.jj_show ? 'at'
   and new.jj_show->>'id'=new.round_id::text
   and new.jj_show is distinct from old.jj_show then
  insert into nav76_private.saved_draws(round_id,drawn_at,snapshot)
  select r.id,r.closed_at,(new.jj_show-'at')
  from public.nav2_rounds r
  where r.id=new.round_id and r.room='rehearsal' and r.kind='draw' and r.title='Sorteo de equipos'
  on conflict(round_id) do nothing;
 end if;
 return new;
end$$;
revoke all on function nav76_private.capture_draw() from public,anon,authenticated;
drop trigger if exists nav76_capture_draw on public.nav2_state;
create trigger nav76_capture_draw after update of jj_show on public.nav2_state
for each row execute function nav76_private.capture_draw();

-- Prefer the original payload for any draw on the TV at migration time.
insert into nav76_private.saved_draws(round_id,drawn_at,snapshot)
select r.id,r.closed_at,st.jj_show-'at'
from public.nav2_state st join public.nav2_rounds r on r.id=st.round_id
where st.room='rehearsal' and st.jj_show->>'type'='team_draw'
 and st.jj_show->>'id'=r.id::text and r.kind='draw' and r.title='Sorteo de equipos'
on conflict(round_id) do nothing;

-- Older draws have the team and names in their pre-existing results, not in the live payload.
-- Import only well-formed rounds whose saved counts match. Reuse an avatar only for an unambiguous exact name.
with rounds as (
 select id,closed_at,results,split_part(body,' ',1)::integer team_count,split_part(body,' ',4)::integer people_count
 from public.nav2_rounds
 where room='rehearsal' and kind='draw' and title='Sorteo de equipos' and closed_at is not null
   and body ~ '^([2-9]|1[0-2]) equipos · [0-9]{1,2} asistentes$' and jsonb_typeof(results)='array'
), teams as (
 select r.id,x.pos,split_part(x.label,': ',1) name,substring(x.label from strpos(x.label,': ')+2) names
 from rounds r cross join lateral jsonb_array_elements_text(r.results) with ordinality x(label,pos)
 where x.label ~ '^[^:]+: .+' and strpos(substring(x.label from strpos(x.label,': ')+2),': ')=0
), workspace as (
 select p.val from public.nav2_workspace w cross join lateral jsonb_array_elements(w.data->'participants') p(val)
 where w.room='rehearsal'
), palette as (
 select array['#f5bb60','#86c8f0','#8cdaab','#e994b4','#d4afff','#ff9c75','#f4e486','#91e0e0','#b9ce7a','#f7a5a4','#acb9f1','#f0c687'] colors
), picks as (
 select t.id,t.pos,x.ord,x.name,(select case when count(*)=1 then max(w.val->>'avatar') end from workspace w where w.val->>'name'=x.name) avatar
 from teams t cross join lateral unnest(string_to_array(t.names,' · ')) with ordinality x(name,ord)
 where btrim(x.name)<>''
)
insert into nav76_private.saved_draws(round_id,drawn_at,snapshot)
select r.id,r.closed_at,jsonb_build_object('type','team_draw','id',r.id,
 'teams',(select jsonb_agg(jsonb_build_object('name',t.name,'color',palette.colors[t.pos::integer]) order by t.pos) from teams t where t.id=r.id),
 'picks',(select jsonb_agg(jsonb_build_object('name',x.name,'team',x.pos-1,'avatar',x.avatar) order by x.pos,x.ord) from picks x where x.id=r.id))
from rounds r cross join palette
where r.people_count between r.team_count and 60 and (select count(*) from teams t where t.id=r.id)=r.team_count
  and (select count(*) from picks p where p.id=r.id)=r.people_count
on conflict(round_id) do nothing;

create or replace function nav76_private.manage_draws(p_action text,p_draw uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare st public.nav2_state%rowtype; r public.nav2_rounds%rowtype; saved jsonb;
begin
 if auth.uid() is null or public.navidad_is_host() is not true then raise exception 'Solo los Jefes'; end if;
 if p_action='list' then
  return coalesce((select jsonb_agg(jsonb_build_object('id',round_id,'at',drawn_at,'teams',jsonb_array_length(snapshot->'teams'),'people',jsonb_array_length(snapshot->'picks')) order by drawn_at desc,round_id desc)
   from nav76_private.saved_draws where snapshot is not null),'[]'::jsonb);
 end if;
 if p_draw is null or p_action is null or p_action not in ('show','remove') then raise exception 'Elige un reparto guardado'; end if;
 perform 1 from public.nav2_gate where id=1 for update nowait;
 select * into st from public.nav2_state where room='rehearsal' for update nowait;
 if not found then raise exception 'No se encuentra la TV'; end if;
 if p_action='remove' then
  if st.jj_show->>'type'='team_draw' and st.round_id=p_draw then raise exception 'Retira este reparto de la TV antes de borrarlo'; end if;
  update nav76_private.saved_draws set snapshot=null where round_id=p_draw and snapshot is not null;
  if not found then raise exception 'Ese reparto ya no está guardado'; end if;
  return jsonb_build_object('round',p_draw);
 end if;
 if st.phase<>'idle' then raise exception 'Deja primero la TV en espera'; end if;
 perform 1 from public.paqui_live_signal where scope='navidad' for update nowait;
 if exists(select 1 from public.paqui_live_signal where scope='navidad' and projected_round is not null) then
  raise exception 'Retira primero Paquillo Live de la TV';
 end if;
 if exists(select 1 from public.nav7_output where room='rehearsal' and media is not null)
    or exists(select 1 from nav73_private.output where room='rehearsal' and token is not null)
    or exists(select 1 from public.nav6_session where room='rehearsal' and status='playing') then
  raise exception 'Retira primero la prueba o el contenido que está en la TV';
 end if;
 select snapshot into saved from nav76_private.saved_draws where round_id=p_draw and snapshot is not null;
 if not found then raise exception 'Ese reparto ya no está guardado'; end if;
 select * into r from public.nav2_rounds where id=p_draw and room='rehearsal' and kind='draw';
 if not found then raise exception 'Ese reparto ya no está disponible'; end if;
 update public.nav2_state set phase='closed',round_id=r.id,kind='draw',title='Equipos guardados',body=r.body,
  alert_id=null,options='[]',deadline=null,vote_count=0,results=r.results,correct=null,ranking=null,updated_at=clock_timestamp()
 where room='rehearsal';
 update public.nav2_state set jj_show=saved||'{"saved":true}'::jsonb,updated_at=clock_timestamp() where room='rehearsal';
 return jsonb_build_object('round',p_draw);
exception when lock_not_available then raise exception 'Otro mando está cambiando la TV. Espera un momento y vuelve a pulsar.';
end$$;
revoke all on function nav76_private.manage_draws(text,uuid) from public,anon,authenticated;
grant execute on function nav76_private.manage_draws(text,uuid) to authenticated;
create or replace function public.nav76_manage_draws(p_action text,p_draw uuid default null)
returns jsonb language sql security invoker set search_path='' as $$
 select nav76_private.manage_draws(p_action,p_draw)
$$;
revoke all on function public.nav76_manage_draws(text,uuid) from public,anon,authenticated;
grant execute on function public.nav76_manage_draws(text,uuid) to authenticated;

commit;
