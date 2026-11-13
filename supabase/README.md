# Supabase

Project: **limepost** · ref `votbltulfdtewmipptaf` · region `ap-south-1` (Mumbai)

- `migrations/` — applied in filename order; all applied to the project:
  - `…000000_content_schema` — posts, topics, tags, authors, public-read RLS
  - `…000100_fix_set_updated_at_search_path` — advisor fix
  - `…000200_authoring` — roles, staff RLS, sign-up profiles, redirects, scheduling, `post-images` storage
  - `20261112000000_news_aggregation` — news sources, inbox items, staff/editor RLS, 14 starter feeds
  - `20261112000100_ai_generations` — AI usage log for daily limits
- `seed.sql` — 24 sample posts, 3 sample authors, 31 tags. Already loaded.

Link the CLI (optional): `npx supabase link --project-ref votbltulfdtewmipptaf`
New migration: `npx supabase migration new <name>` then `npx supabase db push`.
