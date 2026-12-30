-- Equador 2027 v3.0 — armazenamento compartilhado do casal
-- Execute no SQL Editor do projeto nossa-historia-pelo-mundo-sp (São Paulo).
begin;
create table if not exists public.couple_app_state (
  couple_id uuid primary key references public.couples(id) on delete cascade,
  payload jsonb not null,
  updated_by uuid not null default auth.uid() references auth.users(id),
  updated_at timestamptz not null default now()
);
alter table public.couple_app_state enable row level security;
drop policy if exists couple_app_state_member_all on public.couple_app_state;
create policy couple_app_state_member_all on public.couple_app_state for all to authenticated using (public.is_couple_member(couple_id)) with check (public.is_couple_member(couple_id));
grant select, insert, update on public.couple_app_state to authenticated;
commit;
