-- Limepost — Milestone 7: newsletter
-- Subscribers are only ever read or written by the server with the service-role key (no API policies),
-- so email addresses are never exposed through the public API. Editors get counts through a function.

create type public.subscriber_status as enum ('pending', 'active', 'unsubscribed');
create type public.digest_frequency as enum ('daily', 'weekly');

create table public.newsletter_subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null check (email = lower(email) and char_length(email) between 3 and 254),
  status public.subscriber_status not null default 'pending',
  frequency public.digest_frequency not null default 'weekly',
  -- Empty means every topic.
  topics text[] not null default '{}',
  -- Secret in confirm / manage / unsubscribe links. Rotated when someone re-subscribes.
  token uuid not null default gen_random_uuid() unique,
  confirm_sent_at timestamptz,
  confirmed_at timestamptz,
  unsubscribed_at timestamptz,
  last_sent_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint newsletter_subscribers_email_key unique (email)
);
create index newsletter_due_idx on public.newsletter_subscribers (frequency, last_sent_at) where status = 'active';
create trigger newsletter_subscribers_updated_at before update on public.newsletter_subscribers
  for each row execute function public.set_updated_at();
alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from anon, authenticated;

create table public.newsletter_sends (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('daily', 'weekly', 'test')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  recipients integer not null default 0,
  failed integer not null default 0,
  post_count integer not null default 0,
  note text
);
create index newsletter_sends_recent_idx on public.newsletter_sends (started_at desc);
alter table public.newsletter_sends enable row level security;
revoke all on public.newsletter_sends from anon, authenticated;
grant select on public.newsletter_sends to authenticated;
create policy "Editors see newsletter sends" on public.newsletter_sends
  for select to authenticated using (private.is_editor());

-- Counts for the newsroom (no addresses).
create or replace function public.newsletter_stats()
returns table (status public.subscriber_status, frequency public.digest_frequency, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_editor() then
    raise exception 'Editors only' using errcode = '42501';
  end if;
  return query
    select s.status, s.frequency, count(*)::bigint
      from public.newsletter_subscribers s
     group by s.status, s.frequency;
end;
$$;
revoke all on function public.newsletter_stats() from public, anon;
grant execute on function public.newsletter_stats() to authenticated;
