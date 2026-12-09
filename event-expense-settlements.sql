-- Liquidaciones separadas de los gastos originales de cada plan.
create table if not exists public.event_expense_settlements (
 id uuid primary key default gen_random_uuid(),
 event_id uuid not null references public.group_events(id) on delete cascade,
 from_member_id uuid not null references public.group_members(id),
 to_member_id uuid not null references public.group_members(id),
 amount numeric(12,2) not null check (amount > 0),
 created_by uuid not null default auth.uid(),
 created_at timestamptz not null default now(),
 check (from_member_id <> to_member_id)
);
create index if not exists event_expense_settlements_event_idx on public.event_expense_settlements(event_id);
alter table public.event_expense_settlements enable row level security;
revoke all on public.event_expense_settlements from public, anon, authenticated;
grant select, delete on public.event_expense_settlements to authenticated;
grant insert(event_id,from_member_id,to_member_id,amount) on public.event_expense_settlements to authenticated;
drop policy if exists "Members read plan settlements" on public.event_expense_settlements;
create policy "Members read plan settlements" on public.event_expense_settlements for select to authenticated using (
 public.paqui_is_admin() or exists(select 1 from public.group_members m where m.auth_user_id=auth.uid() and m.is_active)
);
drop policy if exists "Parties record plan settlements" on public.event_expense_settlements;
create policy "Parties record plan settlements" on public.event_expense_settlements for insert to authenticated with check (
 created_by=auth.uid() and (public.paqui_is_admin() or exists(select 1 from public.group_members m where m.auth_user_id=auth.uid() and m.is_active and (m.id in (from_member_id,to_member_id) or exists(select 1 from public.group_events e where e.id=event_id and e.created_by=auth.uid()))))
);
drop policy if exists "Recorder reverses plan settlements" on public.event_expense_settlements;
create policy "Recorder reverses plan settlements" on public.event_expense_settlements for delete to authenticated using (created_by=auth.uid() or public.paqui_is_admin());
create or replace function public.paqui_validate_event_settlement() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare debtor_balance numeric; creditor_balance numeric;
begin
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.event_id::text,0));
 with movements as (
  select paid_by as member_id, amount as delta from public.event_expenses where event_id=new.event_id
  union all
  select s.member_id, -s.share_amount from public.event_expense_splits s join public.event_expenses e on e.id=s.expense_id where e.event_id=new.event_id
  union all
  select from_member_id, amount from public.event_expense_settlements where event_id=new.event_id
  union all
  select to_member_id, -amount from public.event_expense_settlements where event_id=new.event_id
 )
 select coalesce(sum(delta) filter(where member_id=new.from_member_id),0),
        coalesce(sum(delta) filter(where member_id=new.to_member_id),0)
 into debtor_balance, creditor_balance from movements;
 if new.amount > least(-debtor_balance,creditor_balance) then
  raise exception 'El saldo pendiente ha cambiado. Actualiza el plan antes de registrar el pago.';
 end if;
 return new;
end $$;
revoke execute on function public.paqui_validate_event_settlement() from public, anon, authenticated;
drop trigger if exists paqui_validate_event_settlement on public.event_expense_settlements;
create trigger paqui_validate_event_settlement before insert on public.event_expense_settlements for each row execute function public.paqui_validate_event_settlement();
