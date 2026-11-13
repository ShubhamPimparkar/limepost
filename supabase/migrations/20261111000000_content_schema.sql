-- Limepost — Milestone 2: core content schema (read-only blog)
-- Tables: profiles, categories, tags, posts, post_tags
-- Write policies for authors/editors arrive with auth in Milestone 4.

-- ---------- Enums ----------
create type public.user_role as enum ('reader', 'author', 'editor', 'admin');
create type public.post_status as enum ('draft', 'in_review', 'scheduled', 'published', 'archived');
create type public.post_source as enum ('original', 'aggregated', 'ai_assisted');

-- ---------- updated_at helper ----------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------- Profiles ----------
-- A profile can exist without a login (e.g. a guest contributor); user_id links it to auth when present.
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users (id) on delete set null,
  username text not null unique check (username ~ '^[a-z0-9_]{3,30}$'),
  display_name text not null,
  bio text,
  avatar_url text,
  role public.user_role not null default 'reader',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------- Categories (mirror src/lib/categories.ts) ----------
create table public.categories (
  id smallint generated always as identity primary key,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  description text,
  sort_order smallint not null default 0,
  seo_title text,
  seo_description text
);

-- ---------- Tags ----------
create table public.tags (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null
);

-- ---------- Posts ----------
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and slug <> 'page'),
  category_id smallint not null references public.categories (id),
  author_id uuid not null references public.profiles (id),
  title text not null check (char_length(title) between 5 and 200),
  excerpt text not null default '',
  content_json jsonb,
  content_html text not null default '',
  cover_image text,
  cover_alt text,
  status public.post_status not null default 'draft',
  source_type public.post_source not null default 'original',
  source_url text,
  featured boolean not null default false,
  published_at timestamptz,
  reading_time smallint not null default 1,
  view_count bigint not null default 0,
  seo_title text,
  seo_description text,
  canonical_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_vector tsvector generated always as (
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(excerpt, '')), 'B') ||
    setweight(to_tsvector('english', regexp_replace(coalesce(content_html, ''), '<[^>]+>', ' ', 'g')), 'C')
  ) stored,
  constraint published_needs_date check (status not in ('published', 'scheduled') or published_at is not null),
  constraint cover_needs_alt check (cover_image is null or cover_alt is not null)
);
create trigger posts_updated_at before update on public.posts
  for each row execute function public.set_updated_at();

create index posts_published_idx on public.posts (published_at desc) where status = 'published';
create index posts_category_idx on public.posts (category_id, published_at desc) where status = 'published';
create index posts_author_idx on public.posts (author_id, published_at desc) where status = 'published';
create index posts_trending_idx on public.posts (view_count desc) where status = 'published';
create index posts_search_idx on public.posts using gin (search_vector);

-- ---------- Post ↔ tag ----------
create table public.post_tags (
  post_id uuid not null references public.posts (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (post_id, tag_id)
);
create index post_tags_tag_idx on public.post_tags (tag_id);

-- ---------- Row-level security: public read of published content ----------
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.tags enable row level security;
alter table public.posts enable row level security;
alter table public.post_tags enable row level security;

create policy "Profiles are public" on public.profiles
  for select to anon, authenticated using (true);

create policy "Categories are public" on public.categories
  for select to anon, authenticated using (true);

create policy "Tags are public" on public.tags
  for select to anon, authenticated using (true);

create policy "Published posts are public" on public.posts
  for select to anon, authenticated
  using (status = 'published' and published_at <= now());

create policy "Tags of published posts are public" on public.post_tags
  for select to anon, authenticated
  using (
    exists (
      select 1 from public.posts p
      where p.id = post_id and p.status = 'published' and p.published_at <= now()
    )
  );

-- Readers never see unpublished content; staff policies come in Milestone 4.
revoke insert, update, delete on public.profiles, public.categories, public.tags, public.posts, public.post_tags from anon, authenticated;
