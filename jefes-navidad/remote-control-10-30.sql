-- Mando de la sesión única (10.30). Ejecutar en SQL Editor después de las
-- fases JJ, Paquillo Live y el sorteo. Se puede volver a ejecutar sin resetear
-- la sala. Comprobar con una cuenta de Jefe: select public.nav_remote();
create schema if not exists nav_remote_private;
revoke all on schema nav_remote_private from public, anon;
grant usage on schema nav_remote_private to authenticated;

-- One small snapshot per poll. Never send slide contents, answers, signed
-- paths, private game data or the TV owner's identity to the remote.
create or replace function nav_remote_private.snapshot()
returns jsonb language sql stable security invoker set search_path = ''
as $$
 select jsonb_build_object(
   'expected',jsonb_build_object('phase',s.phase,'round',s.round_id,'timer',j.status,
     'media',case when o.media is not null then o.media_id end,
     'private',case when public.nav73_allowed() then pr.token end,
     'live',ls.id,'question',r.id,'projected',signal.projected_round,'gate',g.is_live),
   'title',s.title,'kind',s.kind,'show',s.jj_show->>'type','votes',s.vote_count,
   'timer',jsonb_build_object('deadline',j.deadline,'remaining',j.remaining,
       'min',j.min_seconds,'max',j.max_seconds,'armed',a.armed),
   'order',j.game_order,'completed',j.completed,'excluded',j.excluded,
   'active',j.active_game,'intro',i.photo is not null and i.video is not null,
   'media',case when o.media is not null then jsonb_build_object(
     'title',o.media->>'title','intro',o.media->'jj_intro','poster',o.media->'intro_poster') end,
   'owner_tv',public.nav73_allowed() and coalesce(pr.tv_seen>now()-interval '10 seconds',false),
   'occupied',pr.token is not null and not public.nav73_allowed(),
   'live',jsonb_build_object('title',ls.title,'phase',r.phase,'question',r.config->>'title',
     'ends',r.ends_at,'view',r.results_view,'can_expand',r.config->>'kind'<>'text'
       and not coalesce((r.config->>'winner_only')::boolean,false)),
   'tv',coalesce(tv.updated_at>now()-interval '10 seconds',false),
   'spotify',jsonb_build_object('enabled',dj.enabled,'status',
      case when tv.updated_at>now()-interval '10 seconds' and tv.status->>'revision'=dj.revision::text then tv.status->>'dj' end,
      'skip',coalesce(tv.updated_at>now()-interval '10 seconds' and tv.status->>'dj_can_skip'='true',false)),
   'server_time',now()
 )
 from public.nav2_state s
 join public.nav2_gate g on g.id=1
 join public.nav6_session j using(room)
 join public.nav7_output o using(room)
 join public.paqui_live_signal signal on signal.scope='navidad'
 left join public.nav4_armed a using(room)
 left join public.nav_intro_config i on i.singleton
 left join nav73_private.output pr using(room)
 left join public.nav71_dj dj using(room)
 left join public.nav72_tv_status tv using(room)
 left join paqui_live_private.sessions ls on ls.scope=signal.scope and ls.status='live'
 left join paqui_live_private.rounds r on r.session_id=ls.id and r.id=ls.current_round and r.archived_at is null
 where s.room='rehearsal'
$$;
revoke all on function nav_remote_private.snapshot() from public, anon, authenticated;

-- Only this private function can lock the different projections together.
-- Existing game / scoring / media commands remain the authority for each action.
create or replace function nav_remote_private.dispatch(p_action text, p_payload jsonb)
returns jsonb language plpgsql security definer set search_path = '' set lock_timeout = '2s'
as $$
declare
  room_key constant text := 'rehearsal';
  d jsonb; e jsonb; l jsonb; live_args jsonb; op text; message text;
  has_live boolean; free boolean;
begin
  if auth.uid() is null or public.navidad_is_host() is not true then raise exception 'Solo los Jefes'; end if;
  if p_action='status' then return nav_remote_private.snapshot(); end if;
  perform 1 from public.nav2_gate where id=1 for update;
  perform 1 from public.nav2_state where room=room_key for update;
  perform 1 from public.paqui_live_signal where scope='navidad' for update;
  perform 1 from public.nav6_session where room=room_key for update;
  perform 1 from nav73_private.output where room=room_key for update;
  perform 1 from public.nav7_output where room=room_key for update;
  d:=nav_remote_private.snapshot(); e:=d->'expected'; l:=d->'live';
  if d is null or e is distinct from p_payload->'expected' then
    raise exception 'La sala ha cambiado. Revisa lo que está en pantalla y vuelve a pulsar.';
  end if;
  if (d->>'occupied')::boolean then raise exception 'La TV está reservada. Solo la cuenta que la controla puede liberarla.';end if;
  has_live:=e->>'projected' is not null or coalesce(l->>'phase' in ('open','paused'),false);
  free:=not has_live and e->>'private' is null and e->>'phase'='idle' and e->>'timer'<>'playing' and e->>'media' is null;
  live_args:=jsonb_build_object('session',e->'live','round',e->'question');

  if p_action='close' then
    -- Close voting even if it has been hidden or paused. Keep the session,
    -- results and response history for the next question.
    if l->>'phase' in ('open','paused') then perform public.paqui_live_act('close',live_args); end if;
    if e->>'projected' is not null then
      if e->>'live' is not null then perform public.paqui_live_act('hide_tv',live_args);
      else update public.paqui_live_signal set projected_round=null,revision=revision+1 where scope='navidad'; end if;
    end if;
    if e->>'private' is not null then perform public.nav73_command(room_key,'stop');end if;
    if e->>'timer'='playing' then
      perform public.nav6_control(room_key,'finish');
    else
      if e->>'phase'='open' then
        if d->>'kind' in ('text','buzzer') then perform public.nav3_control(room_key,'close');
        else perform public.nav2_control(room_key,'close');end if;
      end if;
      if e->>'phase'<>'idle' then perform public.nav2_control(room_key,'idle');end if;
    end if;
    -- finish normally starts the next countdown. A general stop must not
    -- do so, and 'finished' would erroneously show FIN DE FIESTA on TV.
    update public.nav6_session set status='stopped',duration=null,remaining=null,deadline=null,revision=revision+1
      where room=room_key and status in ('running','paused','finished');
    update public.nav4_armed set armed=false where room=room_key and armed;
    perform public.nav7_command(room_key,'stop');
    perform public.nav7_command(room_key,'stop_sound');
  elsif p_action='results' then
    if e->>'phase'<>'open' or e->>'timer'='playing' or has_live then raise exception 'No hay votación abierta';end if;
    if d->>'kind' in ('text','buzzer') then perform public.nav3_control(room_key,'close');
    elsif d->>'kind' in ('quiz','vote') then perform public.nav2_control(room_key,'close');
    else raise exception 'Esta prueba no tiene resultados para revelar'; end if;
  elsif p_action='live' then
    op:=p_payload->>'op';
    if op is null or op not in ('close','reveal','show_top3','show_all','extend','pause','resume','hide_tv','show_tv')
       or e->>'live' is null or e->>'question' is null or (e->>'projected' is not null and e->>'projected'<>e->>'question')
       or (op='show_tv' and (e->>'phase'<>'idle' or e->>'media' is not null or e->>'private' is not null or e->>'timer'='playing'))
       then raise exception 'Comprueba la pregunta activa';end if;
    if op='show_tv' and e->>'timer'='running' then perform public.nav6_control(room_key,'pause');end if;
    perform public.paqui_live_act(op,live_args);
  elsif p_action='gate' then
    if e->>'gate'='false' and not free then raise exception 'Deja la TV en espera antes de abrir el acceso';end if;
    perform public.nav2_control(room_key,case when e->>'gate'='true' then 'disable' else 'enable' end);
  elsif p_action='timer' then
    if not free then raise exception 'Deja primero la TV en espera';end if;
    op:=case e->>'timer' when 'running' then 'pause' when 'paused' then 'resume' else 'start' end;
    perform public.nav6_control(room_key,op);
  elsif p_action='remove_media' and e->>'media' is not null then
    perform public.nav7_command(room_key,'stop');
  else
    if not free then raise exception 'Pulsa «Cerrar todo» antes de lanzar otra actividad.'; end if;
    if e->>'timer'='running' and p_action<>'game' then perform public.nav6_control(room_key,'pause');end if;
    update public.nav4_armed set armed=false where room=room_key and armed;
    case p_action
      when 'game' then perform public.nav6_control(room_key,'launch',jsonb_build_object('id',p_payload->>'id'));
      when 'intro' then perform public.nav_intro_command(room_key,'play');
      when 'private' then perform public.nav73_command(room_key,'play');
      when 'toast' then
        message:=btrim(coalesce(p_payload->>'message',''));
        if length(message) not between 1 and 180 then raise exception 'Escribe un brindis de hasta 180 caracteres';end if;
        perform public.nav4_launch(room_key,jsonb_build_object('kind','announcement','title','🥂 Brindis de los Jefes','body',message,'game_id','jj-toast','seconds',0,'points',0));
      when 'media' then perform public.nav7_command(room_key,'play',p_payload->>'id');
      when 'question' then
        if e->>'live' is null then raise exception 'Prepara una sesión en Paquillo Live';end if;
        perform public.paqui_live_act('launch_now',live_args||jsonb_build_object('config',p_payload->'config'));
      when 'ranking' then perform public.nav2_control(room_key,'ranking',jsonb_build_object('ranking',p_payload->'ranking'));
      when 'manual' then perform public.nav4_launch(room_key,p_payload->'game');
      else raise exception 'Acción desconocida';
    end case;
  end if;
  return nav_remote_private.snapshot();
exception when lock_not_available then raise exception 'Otro mando está cambiando la TV. Vuelve a pulsar.';
end
$$;
revoke all on function nav_remote_private.dispatch(text,jsonb) from public,anon;
grant execute on function nav_remote_private.dispatch(text,jsonb) to authenticated;

create or replace function public.nav_remote(p_action text default 'status',p_payload jsonb default '{}')
returns jsonb language sql security invoker set search_path = ''
as $$select nav_remote_private.dispatch(p_action,p_payload)$$;
revoke all on function public.nav_remote(text,jsonb) from public,anon;
grant execute on function public.nav_remote(text,jsonb) to authenticated;
