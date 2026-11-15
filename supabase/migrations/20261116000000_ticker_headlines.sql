-- Public, read-only feed of fresh headlines from the newsroom's RSS sources for the site ticker.
-- Only headline, link, outlet and topic are exposed (the same data the outlets publish in their
-- public feeds); the inbox itself stays staff-only.
create or replace function public.ticker_headlines(p_limit int default 12)
returns table (title text, url text, source_name text, category_slug text, published_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select title, url, source_name, category_slug, published_at
  from (
    select n.title, n.url, s.name as source_name, c.slug as category_slug, n.published_at,
           row_number() over (partition by n.source_id order by n.published_at desc) as rn
    from public.news_items n
    join public.news_sources s on s.id = n.source_id and s.active
    join public.categories c on c.id = n.category_id
    where n.published_at > now() - interval '12 hours'
      and n.published_at <= now() + interval '10 minutes'
      and n.post_id is null
      and n.status <> 'dismissed'
      and n.url ~* '^https?://'
  ) ranked
  where rn <= 3
  order by published_at desc
  limit least(greatest(p_limit, 1), 30);
$$;

revoke all on function public.ticker_headlines(int) from public;
grant execute on function public.ticker_headlines(int) to anon, authenticated;
