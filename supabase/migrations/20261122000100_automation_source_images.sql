-- Opt-in: use the source article's own lead image (credited to the outlet) as the cover.
alter table public.newsroom_automation add column if not exists source_images boolean not null default false;
