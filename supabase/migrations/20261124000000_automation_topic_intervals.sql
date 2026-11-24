-- Topic-specific hourly intervals for AI drafting and publishing.
alter table public.newsroom_automation
  add column if not exists topic_intervals jsonb not null default '{}'::jsonb;
