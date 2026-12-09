-- Optional TV banner. Only existing authenticated JJ hosts can read it.
-- Keep the image itself out of the public GitHub repository.
begin;
create table if not exists public.nav75_tv_header (
 id boolean primary key default true check (id),
 webp_base64 text not null check (length(webp_base64) between 32 and 300000)
);
alter table public.nav75_tv_header enable row level security;
revoke all on public.nav75_tv_header from public, anon, authenticated;
grant select on public.nav75_tv_header to authenticated;
drop policy if exists "JJ hosts read TV header" on public.nav75_tv_header;
create policy "JJ hosts read TV header" on public.nav75_tv_header
 for select to authenticated
 using ((select auth.uid()) is not null and (select public.navidad_is_host()));
commit;
