-- Los Jefes 10.30. Aplicar una vez en SQL Editor antes de remote-control-10-30.sql.
-- No importa ni elimina registros. El usuario de la web no puede leer la copia.
create schema if not exists nav_remote_private;
revoke all on schema nav_remote_private from public, anon;
create table if not exists nav_remote_private.rehearsal_backup (
  label text primary key,
  saved_at timestamptz not null default now(),
  snapshot jsonb not null
);
alter table nav_remote_private.rehearsal_backup enable row level security;
revoke all on table nav_remote_private.rehearsal_backup from public, anon, authenticated;
-- Copia de mantenimiento. Ninguna sesión de la web tiene acceso.
do $policy$
begin
  if not exists (select 1 from pg_catalog.pg_policies where schemaname='nav_remote_private'
      and tablename='rehearsal_backup' and policyname='no_client_access') then
    create policy no_client_access on nav_remote_private.rehearsal_backup
      as restrictive for all to public using (false) with check (false);
  end if;
end
$policy$;
