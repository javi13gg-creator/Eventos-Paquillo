-- Paquillo Events — fotos privadas de recetas y recomendaciones.
alter table public.paqui_recommendations
  add column if not exists image_path text,
  add constraint paqui_recommendations_image_path_format check (
    image_path is null or image_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}[.]jpg$'
  );
grant insert (image_path), update (image_path) on public.paqui_recommendations to authenticated;
alter policy paqui_recommendations_insert on public.paqui_recommendations
  with check (
    exists (select 1 from public.group_members m where m.id = author_member_id and m.auth_user_id = (select auth.uid()) and m.is_active)
    and (image_path is null or split_part(image_path,'/',1) = (select auth.uid())::text)
  );
alter policy paqui_recommendations_update on public.paqui_recommendations
  with check (
    exists (select 1 from public.group_members m where m.id = author_member_id and m.auth_user_id = (select auth.uid()) and m.is_active)
    and (image_path is null or split_part(image_path,'/',1) = (select auth.uid())::text)
  );

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('paquillo-recommendations','paquillo-recommendations',false,2097152,array['image/jpeg'])
on conflict (id) do update set public=false,file_size_limit=2097152,allowed_mime_types=array['image/jpeg'];

-- Restrictive guards are scoped to this bucket, so no unrelated policy can open it.
create policy paqui_recommendation_media_read_guard on storage.objects as restrictive for select to public
using (bucket_id <> 'paquillo-recommendations' or
  exists(select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendation_media_upload_guard on storage.objects as restrictive for insert to public
with check (bucket_id <> 'paquillo-recommendations' or (
  exists(select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active)
  and split_part(name,'/',1) = (select auth.uid())::text
  and name ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}[.]jpg$'));
create policy paqui_recommendation_media_update_guard on storage.objects as restrictive for update to public
using (bucket_id <> 'paquillo-recommendations')
with check (bucket_id <> 'paquillo-recommendations');
create policy paqui_recommendation_media_delete_guard on storage.objects as restrictive for delete to public
using (bucket_id <> 'paquillo-recommendations' or (
  exists(select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active)
  and split_part(name,'/',1) = (select auth.uid())::text
  and not exists(select 1 from public.paqui_recommendations r where r.image_path = name)));

create policy paqui_recommendation_media_read on storage.objects for select to authenticated
using (bucket_id = 'paquillo-recommendations' and
  exists(select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active));
create policy paqui_recommendation_media_upload on storage.objects for insert to authenticated
with check (bucket_id = 'paquillo-recommendations' and
  exists(select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active)
  and split_part(name,'/',1) = (select auth.uid())::text);
create policy paqui_recommendation_media_delete on storage.objects for delete to authenticated
using (bucket_id = 'paquillo-recommendations' and
  exists(select 1 from public.group_members m where m.auth_user_id = (select auth.uid()) and m.is_active)
  and split_part(name,'/',1) = (select auth.uid())::text);
