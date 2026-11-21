-- Automated news desk: settings, a marker on auto-drafted posts, and attempt tracking on inbox items.

alter table public.posts add column if not exists auto_drafted boolean not null default false;

alter table public.news_items
  add column if not exists auto_attempted_at timestamptz,
  add column if not exists auto_note text;

create index if not exists news_items_auto_candidates
  on public.news_items (published_at desc)
  where status = 'new' and post_id is null and auto_attempted_at is null;

create table if not exists public.newsroom_automation (
  id smallint primary key default 1 check (id = 1),
  mode text not null default 'off' check (mode in ('off', 'draft', 'publish')),
  daily_cap smallint not null default 8 check (daily_cap between 1 and 30),
  -- Empty = every topic.
  category_slugs text[] not null default '{}',
  -- Byline for auto-drafted stories; must be a staff profile.
  author_id uuid references public.profiles (id) on delete set null,
  -- Hours (IST) when the desk works, so stories are spread through the day.
  start_hour smallint not null default 6 check (start_hour between 0 and 23),
  end_hour smallint not null default 23 check (end_hour between 1 and 24),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null,
  check (end_hour > start_hour)
);

insert into public.newsroom_automation (id, author_id)
select 1, (select id from public.profiles where role = 'admin' order by created_at limit 1)
on conflict (id) do nothing;

alter table public.newsroom_automation enable row level security;

create policy "Staff see automation settings" on public.newsroom_automation
  for select to authenticated using ((select private.is_staff()));

create policy "Editors change automation settings" on public.newsroom_automation
  for update to authenticated
  using ((select private.is_editor()))
  with check ((select private.is_editor()));
