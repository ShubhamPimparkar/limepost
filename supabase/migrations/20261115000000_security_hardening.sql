-- Security hardening (review of 15 Nov 2026)

-- Only web links as story sources (no javascript:, data: …), even when written straight to the API.
alter table public.posts
  add constraint posts_source_url_check check (source_url is null or source_url ~* '^https?://');

-- Readers can't pose as the newsroom in comments: names with these words are for staff only.
create or replace function private.guard_reader_names() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.role = 'reader'
     and (new.display_name ~* '(limepost|admin|editor|moderator|official)'
          or new.username ~* '(limepost|admin|editor|moderator|official)')
     and (tg_op = 'INSERT'
          or new.display_name is distinct from old.display_name
          or new.username is distinct from old.username) then
    raise exception 'reserved_name: That name is reserved. Please choose another.' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
create trigger profiles_guard_reader_names before update on public.profiles
  for each row execute function private.guard_reader_names();

revoke all on all functions in schema private from public, anon;
grant execute on all functions in schema private to authenticated;
