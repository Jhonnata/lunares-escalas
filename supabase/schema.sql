create table if not exists public.lunares_state (
  id text primary key,
  state jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.lunares_state enable row level security;

grant select, insert, update on public.lunares_state to anon, authenticated;

drop policy if exists "lunares_select" on public.lunares_state;
create policy "lunares_select" on public.lunares_state
  for select to anon, authenticated using (true);

drop policy if exists "lunares_insert" on public.lunares_state;
create policy "lunares_insert" on public.lunares_state
  for insert to anon, authenticated with check (id = 'main');

drop policy if exists "lunares_update" on public.lunares_state;
create policy "lunares_update" on public.lunares_state
  for update to anon, authenticated using (id = 'main') with check (id = 'main');
