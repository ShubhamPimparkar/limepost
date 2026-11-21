-- The AI writer's suggested scene for an illustrated cover, kept so a cover can be (re)generated later.
alter table public.posts add column if not exists cover_idea text check (cover_idea is null or char_length(cover_idea) <= 500);
