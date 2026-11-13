-- Limepost — Milestone 6: reader features
-- Comments (with replies, spam holds and reports), saved articles, read counts, self-service account deletion.

-- ---------- Read counts ----------
-- Counting a read must not touch posts.updated_at, or every view would mark the article "Updated".
create or replace function private.posts_set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (to_jsonb(new) - 'view_count' - 'updated_at' - 'search_vector')
     = (to_jsonb(old) - 'view_count' - 'updated_at' - 'search_vector') then
    return new;
  end if;
  new.updated_at = now();
  return new;
end;
$$;
drop trigger posts_updated_at on public.posts;
create trigger posts_updated_at before update on public.posts
  for each row execute function private.posts_set_updated_at();

-- Reads per post per day (IST), for "most read this week" in the newsroom.
create table public.post_reads_daily (
  post_id uuid not null references public.posts (id) on delete cascade,
  day date not null,
  reads integer not null default 0,
  primary key (post_id, day)
);
create index post_reads_daily_day_idx on public.post_reads_daily (day);
alter table public.post_reads_daily enable row level security;
revoke all on public.post_reads_daily from anon, authenticated;
grant select on public.post_reads_daily to authenticated;
create policy "Staff see read stats" on public.post_reads_daily
  for select to authenticated using (private.is_staff());

-- Called by /api/views once per reader session. Only live posts count.
create or replace function public.record_post_view(p_post_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set view_count = view_count + 1
   where id = p_post_id and status in ('published', 'scheduled') and published_at <= now();
  if not found then return; end if;
  insert into public.post_reads_daily as d (post_id, day, reads)
  values (p_post_id, (now() at time zone 'Asia/Kolkata')::date, 1)
  on conflict (post_id, day) do update set reads = d.reads + 1;
end;
$$;
revoke all on function public.record_post_view(uuid) from public;
grant execute on function public.record_post_view(uuid) to anon, authenticated;

-- Most-read posts over the last N days (RLS: staff only, through post_reads_daily).
create or replace function public.top_read_posts(p_days integer default 7, p_limit integer default 10)
returns table (post_id uuid, reads bigint)
language sql stable set search_path = '' as $$
  select d.post_id, sum(d.reads)::bigint as reads
    from public.post_reads_daily d
   where d.day > (now() at time zone 'Asia/Kolkata')::date - greatest(p_days, 1)
   group by d.post_id
   order by reads desc
   limit least(greatest(p_limit, 1), 50)
$$;
revoke all on function public.top_read_posts(integer, integer) from public;
grant execute on function public.top_read_posts(integer, integer) to authenticated;

-- ---------- Comments ----------
create type public.comment_status as enum ('published', 'pending', 'hidden');

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts (id) on delete cascade,
  author_id uuid not null references public.profiles (id) on delete cascade,
  parent_id uuid references public.comments (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 2 and 2000),
  status public.comment_status not null default 'published',
  held_reason text,
  report_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_post_idx on public.comments (post_id, created_at) where status = 'published';
create index comments_queue_idx on public.comments (status, created_at desc);
create index comments_author_idx on public.comments (author_id, created_at desc);
create index comments_parent_idx on public.comments (parent_id);
create trigger comments_updated_at before update on public.comments
  for each row execute function public.set_updated_at();

-- Who wrote it, where it goes and whether it is held are decided here, never by the browser.
create or replace function private.prepare_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := private.my_profile_id();
  parent public.comments;
  links int;
begin
  if me is null then raise exception 'Sign in to comment' using errcode = '42501'; end if;
  new.author_id := me;
  new.body := btrim(new.body);
  new.report_count := 0;
  new.held_reason := null;

  if not exists (select 1 from public.posts p where p.id = new.post_id
                   and p.status in ('published', 'scheduled') and p.published_at <= now()) then
    raise exception 'This story is not open for comments' using errcode = '42501';
  end if;

  if new.parent_id is not null then
    select * into parent from public.comments where id = new.parent_id;
    if parent.id is null or parent.post_id <> new.post_id or parent.status <> 'published' then
      raise exception 'You can only reply to a visible comment on this story' using errcode = '22023';
    end if;
    -- One level of replies: a reply to a reply joins the same thread.
    if parent.parent_id is not null then new.parent_id := parent.parent_id; end if;
  end if;

  if (select count(*) from public.comments
       where author_id = me and created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'rate_limit: You are commenting too fast. Try again in a few minutes.' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.comments
              where author_id = me and post_id = new.post_id and body = new.body
                and created_at > now() - interval '1 day') then
    raise exception 'duplicate: You already posted that comment.' using errcode = 'P0001';
  end if;

  if private.is_staff() then
    new.status := 'published';
  else
    links := (select count(*) from regexp_matches(new.body, '(https?://|www\.)', 'gi'));
    if links >= 2 then
      new.status := 'pending';
      new.held_reason := 'links';
    else
      new.status := 'published';
    end if;
  end if;
  return new;
end;
$$;
create trigger comments_prepare before insert on public.comments
  for each row execute function private.prepare_comment();

alter table public.comments enable row level security;
revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon, authenticated;
grant insert (post_id, parent_id, body) on public.comments to authenticated;
grant update (status, held_reason) on public.comments to authenticated;
grant delete on public.comments to authenticated;

create policy "Published comments on live stories are public" on public.comments
  for select to anon, authenticated
  using (status = 'published' and exists (
    select 1 from public.posts p where p.id = post_id
      and p.status in ('published', 'scheduled') and p.published_at <= now()));
create policy "People see their own comments" on public.comments
  for select to authenticated using (author_id = private.my_profile_id());
create policy "Editors see every comment" on public.comments
  for select to authenticated using (private.is_editor());
create policy "Signed-in people comment" on public.comments
  for insert to authenticated with check (author_id = private.my_profile_id());
create policy "Editors moderate comments" on public.comments
  for update to authenticated using (private.is_editor()) with check (private.is_editor());
create policy "People delete their own comments, editors any" on public.comments
  for delete to authenticated using (author_id = private.my_profile_id() or private.is_editor());

-- ---------- Reports ----------
create table public.comment_reports (
  comment_id uuid not null references public.comments (id) on delete cascade,
  reporter_id uuid not null default private.my_profile_id() references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'abuse', 'off_topic', 'other')),
  created_at timestamptz not null default now(),
  primary key (comment_id, reporter_id)
);
alter table public.comment_reports enable row level security;
revoke all on public.comment_reports from anon, authenticated;
grant select, insert (comment_id, reason) on public.comment_reports to authenticated;
create policy "People report comments" on public.comment_reports
  for insert to authenticated with check (reporter_id = private.my_profile_id());
create policy "Reporters and editors see reports" on public.comment_reports
  for select to authenticated using (reporter_id = private.my_profile_id() or private.is_editor());

-- Three reports send a comment back to the moderation queue.
create or replace function private.count_comment_report() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.comments
     set report_count = report_count + 1,
         status = case when report_count + 1 >= 3 and status = 'published' then 'pending' else status end,
         held_reason = case when report_count + 1 >= 3 and status = 'published' then 'reports' else held_reason end
   where id = new.comment_id;
  return new;
end;
$$;
create trigger comment_reports_count after insert on public.comment_reports
  for each row execute function private.count_comment_report();

-- ---------- Saved articles ----------
create table public.bookmarks (
  profile_id uuid not null default private.my_profile_id() references public.profiles (id) on delete cascade,
  post_id uuid not null references public.posts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (profile_id, post_id)
);
create index bookmarks_recent_idx on public.bookmarks (profile_id, created_at desc);
alter table public.bookmarks enable row level security;
revoke all on public.bookmarks from anon, authenticated;
grant select, insert (post_id), delete on public.bookmarks to authenticated;
create policy "People see their saved stories" on public.bookmarks
  for select to authenticated using (profile_id = private.my_profile_id());
create policy "People save stories" on public.bookmarks
  for insert to authenticated with check (profile_id = private.my_profile_id());
create policy "People unsave stories" on public.bookmarks
  for delete to authenticated using (profile_id = private.my_profile_id());

-- ---------- Delete my account ----------
-- Readers remove themselves (profile, comments, reports, saved stories). Staff accounts own posts,
-- so an admin handles those.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if private.is_staff() then
    raise exception 'staff: Newsroom accounts are removed by an admin.' using errcode = 'P0001';
  end if;
  delete from public.profiles where user_id = uid;
  delete from auth.users where id = uid;
end;
$$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- New helper functions in private must stay callable by signed-in users only.
revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
