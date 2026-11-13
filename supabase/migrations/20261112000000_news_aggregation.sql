-- Limepost — Milestone 5a: news aggregation (RSS sources → inbox → promote to draft)
-- Only headline, a short summary, link, image URL and source are stored — never full articles.

create type public.news_item_status as enum ('new', 'dismissed', 'promoted');

create table public.news_sources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 80),
  feed_url text not null unique check (feed_url ~ '^https?://'),
  site_url text,
  category_id smallint not null references public.categories (id),
  active boolean not null default true,
  etag text,
  last_modified text,
  last_fetched_at timestamptz,
  last_status text,          -- 'ok', 'not-modified', 'error'
  last_error text,
  last_item_count int,
  created_at timestamptz not null default now()
);

create table public.news_items (
  id uuid primary key default gen_random_uuid(),
  source_id uuid not null references public.news_sources (id) on delete cascade,
  category_id smallint not null references public.categories (id),
  url text not null unique,
  title text not null,
  title_key text not null,   -- normalised title, for spotting the same story from two feeds
  summary text not null default '',
  image_url text,
  published_at timestamptz not null default now(),
  fetched_at timestamptz not null default now(),
  status public.news_item_status not null default 'new',
  post_id uuid references public.posts (id) on delete set null,
  handled_by uuid references public.profiles (id) on delete set null,
  handled_at timestamptz
);

create index news_items_inbox_idx on public.news_items (status, category_id, published_at desc);
create index news_items_title_key_idx on public.news_items (title_key, published_at desc);
create index news_items_source_idx on public.news_items (source_id);

-- Where an aggregated post came from, for the credit line on the article.
alter table public.posts add column source_name text;

-- ---------- RLS: staff read the inbox; editors manage sources and run fetches ----------
alter table public.news_sources enable row level security;
alter table public.news_items enable row level security;

grant select, insert, update, delete on public.news_sources, public.news_items to authenticated;
revoke all on public.news_sources, public.news_items from anon;

create policy "Staff see sources" on public.news_sources
  for select to authenticated using (private.is_staff());
create policy "Editors add sources" on public.news_sources
  for insert to authenticated with check (private.is_editor());
create policy "Editors change sources" on public.news_sources
  for update to authenticated using (private.is_editor()) with check (private.is_editor());
create policy "Editors remove sources" on public.news_sources
  for delete to authenticated using (private.is_editor());

create policy "Staff see the inbox" on public.news_items
  for select to authenticated using (private.is_staff());
create policy "Editors add fetched items" on public.news_items
  for insert to authenticated with check (private.is_editor());
create policy "Staff dismiss or promote items" on public.news_items
  for update to authenticated using (private.is_staff()) with check (private.is_staff());
create policy "Editors clean up items" on public.news_items
  for delete to authenticated using (private.is_editor());

-- ---------- Starter feeds (editors can switch any off in Newsroom → Sources) ----------
insert into public.news_sources (name, feed_url, site_url, category_id)
select v.name, v.feed_url, v.site_url, c.id
from (values
  ('BBC News — World', 'https://feeds.bbci.co.uk/news/world/rss.xml', 'https://www.bbc.com/news/world', 'news'),
  ('The Hindu — National', 'https://www.thehindu.com/news/national/feeder/default.rss', 'https://www.thehindu.com/news/national/', 'news'),
  ('TechCrunch', 'https://techcrunch.com/feed/', 'https://techcrunch.com', 'tech'),
  ('The Verge', 'https://www.theverge.com/rss/index.xml', 'https://www.theverge.com', 'tech'),
  ('ESPNcricinfo', 'https://www.cricinfo.com/rss/content/story/feeds/0.xml', 'https://www.espncricinfo.com', 'sports'),
  ('BBC Sport', 'https://feeds.bbci.co.uk/sport/rss.xml', 'https://www.bbc.com/sport', 'sports'),
  ('The Hindu — Movies', 'https://www.thehindu.com/entertainment/movies/feeder/default.rss', 'https://www.thehindu.com/entertainment/movies/', 'movies-tv'),
  ('BBC News — Business', 'https://feeds.bbci.co.uk/news/business/rss.xml', 'https://www.bbc.com/news/business', 'business'),
  ('The Hindu BusinessLine', 'https://www.thehindubusinessline.com/feeder/default.rss', 'https://www.thehindubusinessline.com', 'business'),
  ('ScienceDaily', 'https://www.sciencedaily.com/rss/all.xml', 'https://www.sciencedaily.com', 'science'),
  ('NASA', 'https://www.nasa.gov/feed/', 'https://www.nasa.gov', 'science'),
  ('The Hindu — Life & Style', 'https://www.thehindu.com/life-and-style/feeder/default.rss', 'https://www.thehindu.com/life-and-style/', 'lifestyle'),
  ('Polygon', 'https://www.polygon.com/rss/index.xml', 'https://www.polygon.com', 'gaming'),
  ('Rock Paper Shotgun', 'https://www.rockpapershotgun.com/feed', 'https://www.rockpapershotgun.com', 'gaming')
) as v(name, feed_url, site_url, category)
join public.categories c on c.slug = v.category;
