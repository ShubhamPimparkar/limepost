-- Limepost — Milestone 5b: AI drafting usage log (per-person daily limits + audit trail)
create table public.ai_generations (
  id bigint generated always as identity primary key,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('news', 'brief', 'rewrite')),
  model text not null,
  news_item_id uuid references public.news_items (id) on delete set null,
  post_id uuid references public.posts (id) on delete set null,
  created_at timestamptz not null default now()
);
create index ai_generations_profile_day_idx on public.ai_generations (profile_id, created_at desc);

alter table public.ai_generations enable row level security;
grant select, insert on public.ai_generations to authenticated;
revoke all on public.ai_generations from anon;

create policy "Staff log their own AI use" on public.ai_generations
  for insert to authenticated
  with check (private.is_staff() and profile_id = private.my_profile_id());

create policy "Staff see their own AI use, editors see all" on public.ai_generations
  for select to authenticated
  using (private.is_editor() or profile_id = private.my_profile_id());
