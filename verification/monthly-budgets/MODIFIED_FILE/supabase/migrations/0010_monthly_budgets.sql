-- Cloud monthly budgets are planning limits only; they never create or alter transactions.
-- Every record is scoped to one owner, one ledger, one calendar month, and optionally one expense category.
begin;

create table public.monthly_budgets (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  ledger_id uuid not null,
  month_start date not null check (extract(day from month_start) = 1),
  category_id uuid,
  limit_amount numeric(14,2) not null check (limit_amount > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  foreign key (ledger_id, owner_id) references public.ledgers(id, owner_id) on delete cascade,
  foreign key (category_id, ledger_id) references public.categories(id, ledger_id) on delete cascade
);

create unique index monthly_budgets_one_total_per_month
  on public.monthly_budgets(ledger_id, month_start) where category_id is null;
create unique index monthly_budgets_one_category_per_month
  on public.monthly_budgets(ledger_id, month_start, category_id) where category_id is not null;
create index monthly_budgets_by_owner_month
  on public.monthly_budgets(owner_id, month_start desc, ledger_id);

create function public.validate_monthly_budget_category()
returns trigger language plpgsql set search_path = '' as $$
begin
  if new.category_id is not null and not exists (
    select 1 from public.categories c
    where c.id = new.category_id and c.ledger_id = new.ledger_id and c.flow = 'expense'
  ) then
    raise exception 'monthly budget category must be an expense category in the same ledger' using errcode = '23514';
  end if;
  new.updated_at = now();
  return new;
end;
$$;

create trigger monthly_budgets_category_guard
before insert or update on public.monthly_budgets
for each row execute function public.validate_monthly_budget_category();

alter table public.monthly_budgets enable row level security;
create policy monthly_budgets_owner_all on public.monthly_budgets for all
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));
revoke all on public.monthly_budgets from anon, public;
grant select, insert, update, delete on public.monthly_budgets to authenticated;

do $$
begin
  if to_regclass('pg_catalog.pg_publication') is not null
     and exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1 from pg_catalog.pg_publication_tables
       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'monthly_budgets'
     ) then
    execute 'alter publication supabase_realtime add table public.monthly_budgets';
  end if;
end;
$$;

commit;
