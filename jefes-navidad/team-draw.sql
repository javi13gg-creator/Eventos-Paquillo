begin;
create schema if not exists nav76_private;
revoke all on schema nav76_private from public, anon, authenticated;
grant usage on schema nav76_private to authenticated;

create or replace function nav76_private.team_draw(p_count integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
 w public.nav2_workspace%rowtype;
 st public.nav2_state%rowtype;
 active_n integer; kept_n integer; rid uuid;
 palette text[]:=array['#f5bb60','#86c8f0','#8cdaab','#e994b4','#d4afff','#ff9c75','#f4e486','#91e0e0','#b9ce7a','#f7a5a4','#acb9f1','#f0c687'];
 chosen jsonb; shuffled jsonb; updated_people jsonb; public_teams jsonb; public_picks jsonb; summary jsonb;
 protected_n integer; drawing_at timestamptz;
begin
 if auth.uid() is null or not public.navidad_is_host() then raise exception 'Solo los Jefes'; end if;
 if p_count is null or p_count not between 2 and 12 then raise exception 'Elige entre 2 y 12 equipos'; end if;
 perform 1 from public.nav2_gate where id=1 for update nowait;
 select * into st from public.nav2_state where room='rehearsal' for update nowait;
 if not found or st.phase<>'idle' then raise exception 'Deja primero la TV en espera'; end if;
 perform 1 from public.paqui_live_signal where scope='navidad' for update nowait;
 if exists(select 1 from public.paqui_live_signal where scope='navidad' and projected_round is not null) then
  raise exception 'Retira primero Paquillo Live de la TV';
 end if;
 if exists(select 1 from public.nav7_output where room='rehearsal' and media is not null)
    or exists(select 1 from nav73_private.output where room='rehearsal' and token is not null)
    or exists(select 1 from public.nav6_session where room='rehearsal' and status='playing') then
  raise exception 'Retira primero la prueba o el contenido que está en la TV';
 end if;
 select * into w from public.nav2_workspace where room='rehearsal' for update nowait;
 if not found then raise exception 'No se encuentra la lista de asistencia'; end if;
 select count(*) into active_n from jsonb_array_elements(w.data->'participants') p where coalesce((p->>'active')::boolean,true);
 if active_n<p_count then raise exception 'Hay % asistentes presentes; elige como máximo ese número de equipos',active_n; end if;
 if active_n>60 then raise exception 'El sorteo de TV admite hasta 60 asistentes'; end if;
 with team_rows as (
  select t.val,t.ord,exists(
   select 1 from jsonb_array_elements(w.data->'ledger') e
   where e->>'team_id'=t.val->>'id' or (e->>'target'='team' and e->>'target_id'=t.val->>'id')
  ) keeps_points
  from jsonb_array_elements(w.data->'teams') with ordinality t(val,ord)
 ), kept as (
  select * from team_rows order by keeps_points desc,ord limit p_count
 )
 select (select count(*) from team_rows where keeps_points),coalesce(jsonb_agg(val order by ord),'[]'::jsonb)
 into protected_n,chosen from kept;
 if protected_n>p_count then raise exception 'Elige al menos % equipos para conservar los que tienen puntos',protected_n; end if;
 kept_n:=jsonb_array_length(chosen);
 for n in kept_n+1..p_count loop
  chosen:=chosen||jsonb_build_array(jsonb_build_object('id',gen_random_uuid(),'name','Equipo '||n,'color',palette[n]));
 end loop;
 with entrants as (
  select p,row_number() over(order by random())-1 as n
  from jsonb_array_elements(w.data->'participants') p where coalesce((p->>'active')::boolean,true)
 )
 select jsonb_agg(jsonb_build_object('id',p->>'id','name',p->>'name','avatar',p->>'avatar','team',mod(n,p_count)::integer) order by n)
 into shuffled from entrants;
 select jsonb_agg(case when pick.val is not null then p.val||jsonb_build_object('team_id',chosen->((pick.val->>'team')::integer)->>'id')
  when exists(select 1 from jsonb_array_elements(chosen) t where t->>'id'=p.val->>'team_id') then p.val
  else p.val||jsonb_build_object('team_id',null) end order by p.ord)
 into updated_people from jsonb_array_elements(w.data->'participants') with ordinality p(val,ord)
 left join lateral(select val from jsonb_array_elements(shuffled) j(val) where j.val->>'id'=p.val->>'id' limit 1) pick on true;
 select jsonb_agg(p-'id' order by n) into public_picks from jsonb_array_elements(shuffled) with ordinality x(p,n);
 select jsonb_agg(jsonb_build_object('name',t.val->>'name','color',t.val->>'color') order by t.n),
        jsonb_agg((t.val->>'name')||': '||(select string_agg(p.val->>'name',' · ' order by p.n) from jsonb_array_elements(shuffled) with ordinality p(val,n) where (p.val->>'team')::integer=t.n-1) order by t.n)
 into public_teams,summary from jsonb_array_elements(chosen) with ordinality t(val,n);
 update public.nav2_workspace set data=jsonb_set(jsonb_set(w.data,'{teams}',chosen),'{participants}',updated_people),
  revision=revision+1,updated_at=clock_timestamp() where room='rehearsal';
 insert into public.nav2_rounds(room,kind,title,body,options,points,results,created_by,closed_at)
 values('rehearsal','draw','Sorteo de equipos',p_count||' equipos · '||active_n||' asistentes','[]'::jsonb,0,summary,auth.uid(),clock_timestamp()) returning id into rid;
 update public.nav2_state set phase='closed',round_id=rid,kind='draw',title='Sorteo de equipos',body=p_count||' equipos · '||active_n||' asistentes',
  alert_id=null,options='[]',deadline=null,vote_count=0,results=summary,correct=null,ranking=null,updated_at=clock_timestamp() where room='rehearsal';
 -- The existing round-change trigger clears jj_show on the first update.
 drawing_at:=clock_timestamp()+interval '2 seconds';
 update public.nav2_state set jj_show=jsonb_build_object('type','team_draw','id',rid,'at',drawing_at,'teams',public_teams,'picks',public_picks),
  updated_at=clock_timestamp() where room='rehearsal';
 return jsonb_build_object('round',rid,'teams',p_count,'people',active_n);
exception when lock_not_available then raise exception 'Otro mando está cambiando la TV. Espera un momento y vuelve a pulsar.';
end$$;
revoke all on function nav76_private.team_draw(integer) from public,anon,authenticated;
grant execute on function nav76_private.team_draw(integer) to authenticated;
create or replace function public.nav76_team_draw(p_count integer)
returns jsonb language sql security invoker set search_path='' as $$
select nav76_private.team_draw(p_count)
$$;
revoke all on function public.nav76_team_draw(integer) from public,anon,authenticated;
grant execute on function public.nav76_team_draw(integer) to authenticated;
commit;
