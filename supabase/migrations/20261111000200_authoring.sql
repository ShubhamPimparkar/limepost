-- Limepost — Milestone 4: authoring, roles and admin
-- Readers sign up → profile with role 'reader'. Admins promote users to author / editor / admin.
-- Authors: create and edit their own drafts, submit for review. Editors: review, publish, schedule, edit anything.

-- ---------- Private helpers (not exposed through the API) ----------
create schema if not exists private;
grant usage on schema private to authenticated;

create or replace function private.my_profile_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select id from public.profiles where user_id = (select auth.uid())
$$;

create or replace function private.my_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where user_id = (select auth.uid())
$$;

create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('author', 'editor', 'admin'), false)
$$;

create or replace function private.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() in ('editor', 'admin'), false)
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.my_role() = 'admin', false)
$$;

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;

-- ---------- Profiles for new sign-ups ----------
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  base text;
  candidate text;
  n int := 0;
begin
  base := left(regexp_replace(lower(split_part(coalesce(new.email, 'reader'), '@', 1)), '[^a-z0-9_]', '_', 'g'), 24);
  if length(base) < 3 then base := base || '_user'; end if;
  candidate := base;
  while exists (select 1 from public.profiles where username = candidate) loop
    n := n + 1;
    candidate := base || '_' || n;
  end loop;

  insert into public.profiles (user_id, username, display_name, avatar_url)
  values (
    new.id,
    candidate,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data ->> 'avatar_url'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

-- Only admins can change roles (SQL editor / service role, where auth.uid() is null, may too).
create or replace function private.guard_profile_role() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role is distinct from old.role
     and (select auth.uid()) is not null
     and not private.is_admin() then
    raise exception 'Only admins can change roles';
  end if;
  return new;
end;
$$;

create trigger profiles_guard_role before update on public.profiles
  for each row execute function private.guard_profile_role();

-- ---------- Posts: review fields, scheduled posts go live on their own ----------
alter table public.posts
  add column review_note text,
  add column submitted_at timestamptz;

-- A scheduled post becomes public as soon as its publish time passes — no cron job needed.
drop policy "Published posts are public" on public.posts;
create policy "Live posts are public" on public.posts
  for select to anon, authenticated
  using (status in ('published', 'scheduled') and published_at <= now());

drop index public.posts_published_idx;
drop index public.posts_category_idx;
drop index public.posts_author_idx;
drop index public.posts_trending_idx;
create index posts_live_idx on public.posts (published_at desc) where status in ('published', 'scheduled');
create index posts_live_category_idx on public.posts (category_id, published_at desc) where status in ('published', 'scheduled');
create index posts_live_author_idx on public.posts (author_id, published_at desc) where status in ('published', 'scheduled');
create index posts_live_trending_idx on public.posts (view_count desc) where status in ('published', 'scheduled');
create index posts_status_idx on public.posts (status, updated_at desc);

-- ---------- Staff access ----------
grant insert, update, delete on public.posts to authenticated;
grant insert, delete on public.post_tags to authenticated;
grant insert on public.tags to authenticated;
grant update (username, display_name, bio, avatar_url, role) on public.profiles to authenticated;

create policy "Staff see their own posts, editors see all" on public.posts
  for select to authenticated
  using (private.is_editor() or author_id = private.my_profile_id());

create policy "Staff create posts" on public.posts
  for insert to authenticated
  with check (
    private.is_editor()
    or (private.is_staff() and author_id = private.my_profile_id()
        and status in ('draft', 'in_review') and featured = false)
  );

create policy "Authors edit own drafts, editors edit all" on public.posts
  for update to authenticated
  using (
    private.is_editor()
    or (private.is_staff() and author_id = private.my_profile_id() and status in ('draft', 'in_review'))
  )
  with check (
    private.is_editor()
    or (private.is_staff() and author_id = private.my_profile_id()
        and status in ('draft', 'in_review') and featured = false)
  );

create policy "Editors delete posts, authors delete own drafts" on public.posts
  for delete to authenticated
  using (
    private.is_editor()
    or (private.is_staff() and author_id = private.my_profile_id() and status = 'draft')
  );

-- post_tags: visible when the post is visible (posts RLS applies inside the subquery).
drop policy "Tags of published posts are public" on public.post_tags;
create policy "Tags of visible posts are visible" on public.post_tags
  for select to anon, authenticated
  using (exists (select 1 from public.posts p where p.id = post_id));

create policy "Staff tag posts they can edit" on public.post_tags
  for insert to authenticated
  with check (exists (
    select 1 from public.posts p where p.id = post_id
      and (private.is_editor() or (p.author_id = private.my_profile_id() and p.status in ('draft', 'in_review')))
  ));

create policy "Staff untag posts they can edit" on public.post_tags
  for delete to authenticated
  using (exists (
    select 1 from public.posts p where p.id = post_id
      and (private.is_editor() or (p.author_id = private.my_profile_id() and p.status in ('draft', 'in_review')))
  ));

create policy "Staff create tags" on public.tags
  for insert to authenticated with check (private.is_staff());

create policy "Users edit their own profile, admins edit any" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()) or private.is_admin())
  with check (user_id = (select auth.uid()) or private.is_admin());

-- ---------- Redirects (kept automatically when a live post's URL changes) ----------
create table public.redirects (
  id bigint generated always as identity primary key,
  from_path text not null unique,
  to_path text not null,
  created_at timestamptz not null default now(),
  constraint redirect_not_self check (from_path <> to_path)
);
alter table public.redirects enable row level security;
create policy "Redirects are public" on public.redirects for select to anon, authenticated using (true);

create or replace function private.record_post_redirect() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  old_path text;
  new_path text;
begin
  old_path := '/' || (select slug from public.categories where id = old.category_id) || '/' || old.slug;
  new_path := '/' || (select slug from public.categories where id = new.category_id) || '/' || new.slug;
  if old_path = new_path then return new; end if;

  delete from public.redirects where from_path = new_path;               -- moved back to an old URL
  update public.redirects set to_path = new_path where to_path = old_path; -- no redirect chains
  insert into public.redirects (from_path, to_path) values (old_path, new_path)
    on conflict (from_path) do update set to_path = excluded.to_path;
  return new;
end;
$$;

create trigger posts_record_redirect
  after update of slug, category_id on public.posts
  for each row
  when (old.status in ('published', 'scheduled') and (old.slug is distinct from new.slug or old.category_id is distinct from new.category_id))
  execute function private.record_post_redirect();

-- ---------- Image storage ----------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 5242880,
        array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'])
on conflict (id) do nothing;

-- Staff upload into a folder named after their user id: post-images/<uid>/<file>
create policy "Staff upload post images" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'post-images'
    and private.is_staff()
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Staff delete their own post images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'post-images' and (storage.foldername(name))[1] = (select auth.uid())::text);
