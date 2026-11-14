-- Credit line for cover images (required by most free licences, e.g. CC BY).
alter table public.posts
  add column cover_credit text check (char_length(cover_credit) <= 300),
  add column cover_credit_url text check (cover_credit_url ~ '^https://'),
  add column cover_license_url text check (cover_license_url ~ '^https://');
