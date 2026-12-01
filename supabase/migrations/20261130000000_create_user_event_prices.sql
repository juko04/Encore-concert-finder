-- Migration: 20261130000000_create_user_event_prices.sql
-- Description: Ticket prices a signed-in user typed in for a show that has no listed price.
-- Invariant: private to the user who entered it. It is never shown to anyone else and never
--   written to the shared catalog (event_ticket_links), so it cannot pass as source data.
-- Invariant: Account deletion (auth.users) cascades to these rows.

create table if not exists public.user_event_prices (
  user_id uuid not null references auth.users(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  price numeric(8, 2) not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),

  primary key (user_id, event_id),
  -- USD. Zero is excluded: free admission is only ever established by the event's own data.
  constraint check_user_event_price_range check (price > 0 and price <= 10000)
);

create index if not exists idx_user_event_prices_event_id
  on public.user_event_prices (event_id);

alter table public.user_event_prices enable row level security;

revoke all on public.user_event_prices from anon;
grant select, insert, update, delete on public.user_event_prices to authenticated;

create policy "Users can select own event prices"
  on public.user_event_prices
  for select
  using ((select auth.uid()) = user_id);

create policy "Users can insert own event prices"
  on public.user_event_prices
  for insert
  with check ((select auth.uid()) = user_id);

create policy "Users can update own event prices"
  on public.user_event_prices
  for update
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy "Users can delete own event prices"
  on public.user_event_prices
  for delete
  using ((select auth.uid()) = user_id);
