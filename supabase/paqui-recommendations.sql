-- Paquillo Events: recetas y recomendaciones de pelis/series.
-- Las secciones son independientes, con un esquema común para publicaciones y votos.
create table public.paqui_recommendations (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('recipe','screen')),
  author_member_id uuid not null references public.group_members(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 140),
  category text not null check (char_length(btrim(category)) between 1 and 60),
  description text not null default '' check (char_length(description) <= 4000),
  ingredients text not null default '' check (char_length(ingredients) <= 4000),
  minutes integer check (minutes between 1 and 1440),
  servings integer check (servings between 1 and 1000),
  platform text not null default '' check (char_length(platform) <= 100),
  viewing_status text not null default '' check (viewing_status in ('','Viendo','Terminada')),
  link_url text not null default '' check (char_length(link_url) <= 2000 and (link_url = '' or link_url ~* '^https?://')),
  image_url text not null default '' check (char_length(image_url) <= 2000 and (image_url = '' or image_url ~* '^https?://')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint paqui_recommendation_kind_fields check (
    (kind = 'recipe' and category in ('Entrante','Principal','Postre','Desayuno','Bebida','Otra') and platform = '' and viewing_status = '' and (btrim(description) <> '' or link_url <> ''))
    or (kind = 'screen' and category in ('Película','Serie','Documental') and ingredients = '' and minutes is null and servings is null and viewing_status <> '' and btrim(description) <> '')
  )
);
create index paqui_recommendations_kind_created_idx on public.paqui_recommendations(kind, created_at desc);
create index paqui_recommendations_author_idx on public.paqui_recommendations(author_member_id);

create table public.paqui_recommendation_votes (
  recommendation_id uuid not null references public.paqui_recommendations(id) on delete cascade,
  member_id uuid not null references public.group_members(id) on delete cascade,
  vote smallint not null check (vote in (-1,1)),
  primary key (recommendation_id, member_id)
);
create index paqui_recommendation_votes_member_idx on public.paqui_recommendation_votes(member_id);

alter table public.paqui_recommendations enable row level security;
alter table public.paqui_recommendation_votes enable row level security;
revoke all on public.paqui_recommendations, public.paqui_recommendation_votes from anon, authenticated;
grant select, delete on public.paqui_recommendations to authenticated;
grant insert (kind, author_member_id, title, category, description, ingredients, minutes, servings, platform, viewing_status, link_url, image_url) on public.paqui_recommendations to authenticated;
grant update (title, category, description, ingredients, minutes, servings, platform, viewing_status, link_url, image_url, updated_at) on public.paqui_recommendations to authenticated;
grant select, insert, delete on public.paqui_recommendation_votes to authenticated;
grant update (vote) on public.paqui_recommendation_votes to authenticated;

create policy paqui_recommendations_read on public.paqui_recommendations for select to authenticated
using (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendations_insert on public.paqui_recommendations for insert to authenticated
with check (exists (select 1 from public.group_members m where m.id = author_member_id and m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendations_update on public.paqui_recommendations for update to authenticated
using (exists (select 1 from public.group_members m where m.id = author_member_id and m.auth_user_id = (select auth.uid()) and m.is_active))
with check (exists (select 1 from public.group_members m where m.id = author_member_id and m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendations_delete on public.paqui_recommendations for delete to authenticated
using (exists (select 1 from public.group_members m where m.id = author_member_id and m.auth_user_id = (select auth.uid()) and m.is_active));

create policy paqui_recommendation_votes_read on public.paqui_recommendation_votes for select to authenticated
using (exists (select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendation_votes_insert on public.paqui_recommendation_votes for insert to authenticated
with check (exists (select 1 from public.group_members m where m.id = member_id and m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendation_votes_update on public.paqui_recommendation_votes for update to authenticated
using (exists (select 1 from public.group_members m where m.id = member_id and m.auth_user_id = (select auth.uid()) and m.is_active))
with check (exists (select 1 from public.group_members m where m.id = member_id and m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendation_votes_delete on public.paqui_recommendation_votes for delete to authenticated
using (exists (select 1 from public.group_members m where m.id = member_id and m.auth_user_id = (select auth.uid()) and m.is_active));
