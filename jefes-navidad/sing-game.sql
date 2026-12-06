-- Add the game without touching any active round, scores or archived games.
-- The private song bank is loaded separately, not distributed with the website.
begin;
insert into public.nav6_catalog(id,position,title,instructions)
values('11',11,'🎤 ¡Canta la frase!','Los Jefes leen una frase sin música ni entonación. Cantadla con la melodía original e intentad adivinar el título. Podéis pedir otra pista, pero el premio se reduce a la mitad. Se puede jugar con puntos o fichas, sin alcohol.')
on conflict(id) do nothing;

alter table public.nav6_session alter column game_order set default array['01','02','03','04','05','06','07','08','09','10','11']::text[];
update public.nav6_session set game_order=array_append(game_order,'11'), revision=revision+1 where not '11'=any(game_order);

do $sing$
declare ctl text:=pg_get_functiondef('public.nav6_control(text,text,jsonb)'::regprocedure);
 decl text:='cardinality(ord)<>10 or (select count(distinct x) from unnest(ord) x)<>10';
 repl text:='cardinality(ord) is distinct from (select count(*) from public.nav6_catalog) or (select count(distinct x) from unnest(ord) x)<>cardinality(ord)';
 video text:=pg_get_functiondef('public.nav7_on_round()'::regprocedure);
 oldkeys text:='''jj-08'',''jj-09''';
 newkeys text:='''jj-08'',''jj-09'',''jj-11''';
begin
 if strpos(ctl,decl)>0 then execute replace(ctl,decl,repl);
 elsif strpos(ctl,repl)=0 then raise exception 'La validación de orden no coincide'; end if;
 if strpos(video,newkeys)=0 then
  if strpos(video,oldkeys)=0 then raise exception 'Los juegos con vídeo no coinciden'; end if;
  execute replace(video,oldkeys,newkeys);
 end if;
end;
$sing$;
commit;
