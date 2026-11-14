# Limepost

A multi-topic, SEO-first blog — news, tech, sports, movies, business, science, lifestyle and gaming.
Built serverless with **Next.js (App Router) on Vercel** and **Supabase** (Postgres, Auth, Storage).

## Stack

| Layer                 | Choice                                                                   |
| --------------------- | ------------------------------------------------------------------------ |
| Framework             | Next.js + React + TypeScript                                             |
| Styling               | Tailwind CSS v4, design tokens in `src/app/globals.css`, shadcn/ui-ready |
| Theme                 | Dark-first, light theme via `next-themes`                                |
| Data / Auth / Storage | Supabase (`src/lib/supabase`)                                            |
| Quality               | ESLint, Prettier, Husky + lint-staged, Vitest, GitHub Actions            |
| Hosting               | Vercel                                                                   |

## Getting started

Requires Node 22 (see `.nvmrc`).

```bash
npm install
cp .env.example .env.local   # fill in values when the Supabase project exists
npm run dev                  # http://localhost:3000
```

## Content: local mode vs Supabase

The site needs **no services to run**. Pages read content through `src/lib/content`:

- **No Supabase env vars** → sample content from `src/content/sample-content.json` (24 posts, 3 authors).
- **`NEXT_PUBLIC_SUPABASE_URL` + `NEXT_PUBLIC_SUPABASE_ANON_KEY` set** → live data from Supabase.

To load the same sample data into Supabase later:

```bash
npx supabase link --project-ref <ref>
npx supabase db push              # applies supabase/migrations
psql "$DATABASE_URL" -f supabase/seed.sql   # or paste seed.sql into the SQL editor
```

(With a local Supabase via Docker, `npx supabase start` then `npx supabase db reset` runs both.)

## Routes

| URL                                  | Page                                             |
| ------------------------------------ | ------------------------------------------------ |
| `/`                                  | Home: featured story, trending, latest, topics   |
| `/{topic}` · `/{topic}/page/{n}`     | Topic page with pagination                       |
| `/{topic}/{slug}`                    | Article                                          |
| `/tag/{slug}` · `/author/{username}` | Tag and author archives (paginated)              |
| `/search?q=`                         | Search (not indexed)                             |
| `POST /api/revalidate`               | Refresh cached pages (needs `REVALIDATE_SECRET`) |

Pages are pre-rendered and refreshed every 5 minutes (ISR), or instantly via `/api/revalidate`.

## Newsroom (admin)

`/admin` is the newsroom: dashboard, posts, review queue, editor, users & roles. It needs Supabase.

| Role   | Can                                                                                |
| ------ | ---------------------------------------------------------------------------------- |
| Reader | Sign in (comments arrive in M6)                                                    |
| Author | Write drafts, upload images, submit for review                                     |
| Editor | Everything authors can, plus publish, schedule, request changes, unpublish, delete |
| Admin  | Everything editors can, plus change roles at `/admin/users`                        |

The same rules are enforced twice: in `src/lib/admin/workflow.ts` (friendly errors) and in Postgres RLS
(the real gate). Scheduled posts go live on their own at their publish time. Changing a live post's slug
or topic keeps the old URL working with a 301 redirect.

### News inbox (RSS aggregation)

- **Newsroom → Sources** (editors): add RSS/Atom feeds per topic. Each feed is fetched once to check it
  works before it's saved. 14 starter feeds are included; pause or remove any.
- **Fetch now** pulls every active source. Duplicates are skipped by URL (tracking parameters removed)
  and by headline within 3 days. Items older than 2 days are ignored; un-promoted items are deleted
  after 2 days.
- **Newsroom → News inbox** (all staff): browse by topic, open the original, **Promote to draft** (creates a
  draft with the summary and the source credited on the article) or **Dismiss**.
- Only headline, a ~400-character summary, link, image URL and source name are stored — never full
  articles. Check each publisher's RSS terms before using their feed commercially.

**Automatic fetching** (after deploy): set `SUPABASE_SERVICE_ROLE_KEY` and `CRON_SECRET` in the host's
env, then add repository secrets `SITE_URL` and `CRON_SECRET`. `.github/workflows/fetch-news.yml` calls
`GET /api/cron/fetch-news` every 30 minutes (Vercel Hobby only allows daily cron jobs, so GitHub Actions
does the scheduling).

### AI drafting (Gemini)

Set `GEMINI_API_KEY` in `.env.local` (free key from Google AI Studio). Then:

- **News inbox → Draft with AI** writes an original article from a story's headline and summary, with
  three headline options, standfirst, tags and SEO fields, and credits the source on the page.
- **Editor → AI assistant** drafts from a brief (or from the post's source), shows headline options, and
  only replaces your text when you choose **Use this draft**.
- Posts made with AI are marked _AI-assisted_ in the newsroom and carry a short disclosure line on the
  article. They still go through normal review: only editors can publish.
- The model writes plain text; the HTML is built and escaped by our code, then sanitised again on save.
- Drafts can include links and embeds. The model suggests `[anchor](url)` links and media; every link is
  fetched and dropped if it doesn't exist. YouTube videos are found through the YouTube Data API
  (`YOUTUBE_API_KEY`, a Google Cloud key with "YouTube Data API v3" enabled, 100 of 10,000 free daily
  units per search). X posts are kept only when X's oEmbed confirms them. The newsroom message lists what
  was kept and dropped.
- Limits: `AI_DAILY_LIMIT` drafts per person per day (default 25, resets at midnight IST), logged in
  `ai_generations`. Free-tier prompts may be used by Google to improve its models — don't send private data.

### Free cover images (Unsplash, Pexels, Openverse)

- The image finder has a tab per library: **Unsplash** and **Pexels** (when `UNSPLASH_ACCESS_KEY` /
  `PEXELS_API_KEY` are set; both free) and **Openverse** (no key). "Pick one for me" tries them in that
  order.
- **Unsplash** photos are shown straight from Unsplash's CDN (their API terms forbid re-hosting) and each
  use is reported to Unsplash; credit reads "Photo by … on Unsplash". Demo keys allow 50 searches an
  hour; apply for production in the Unsplash dashboard for 1,000.
- **Pexels** photos are copied into our storage like Openverse ones; credit reads "Photo by … on
  Pexels". 200 searches an hour, 20,000 a month.

#### Openverse

- **Editor → Cover image → Find free image** searches [Openverse](https://openverse.org) (Wikimedia
  Commons, the WordPress Photo Directory, Flickr Creative Commons, NASA, StockSnap…) using search terms
  Gemini writes from the headline (keywords if AI is off). Only licences that allow commercial use and
  edits are shown (CC0, public domain, CC BY, CC BY-SA). **Pick one for me** chooses the best wide image.
- The chosen image is copied into our storage (resized to 1600 px WebP) and gets a credit line with
  links to the original and its licence, shown under the cover. You can edit the credit for your own
  or press-kit images.
- **Draft with AI** from the news inbox adds a free cover the same way (best effort).
- Searches only news-friendly libraries (`IMAGE_SOURCES` in `src/lib/images/openverse.ts`): Flickr,
  Wikimedia Commons, WordPress Photos, StockSnap, Rawpixel, NASA, SpaceX and Nappy.
- Always check the original before publishing, especially photos of real people.
- No key needed (anonymous limit: about 20 searches a minute, 200 a day).

### One-time Supabase Auth setup

1. **Authentication → URL Configuration**: Site URL `http://localhost:3000`; add redirect URL
   `http://localhost:3000/**` (add your real domain later).
2. **Email magic links** work out of the box (Supabase's built-in mailer is rate-limited; add SMTP such as
   Resend before launch).
3. **Google / GitHub** (optional): enable under **Authentication → Providers** with each provider's client ID
   and secret. Callback URL to register with the provider: `https://votbltulfdtewmipptaf.supabase.co/auth/v1/callback`.
   Then set `NEXT_PUBLIC_AUTH_PROVIDERS=google` (or `google,github`) so the buttons appear on `/login`.

## Reader features

- **Accounts**: anyone can sign in at `/login` (email link; Google/GitHub if enabled). `/account` has saved
  stories, the reader's comments, profile editing, sign-out and self-service account deletion (readers
  only; staff accounts own posts, so an admin removes them).
- **Comments** load in the browser under each article, so article pages stay cached. One level of
  replies, delete your own, report others. The database (`prepare_comment` trigger) sets the author,
  allows comments only on live stories, limits each person to 5 comments per 10 minutes, blocks
  duplicates and holds comments with 2+ links. Three reports send a comment back for review. Editors
  moderate at **Newsroom → Comments** (held / reported / recent / hidden) or hide inline on the article.
- **Saved stories**: the Save button on articles (`bookmarks` table, private to each reader).
- **Read counts**: a reader who stays on a story for 4 seconds with the tab visible counts once per
  session (`/api/views` → `record_post_view`; bots are skipped). Shown as "1.2K reads" on articles (updates
  with the page cache, about every 5 minutes), as a Reads column in the newsroom, and as "Most read this
  week" on the dashboard (`post_reads_daily`). Counting a read never changes a post's "Updated" date.

## Newsletter

- Sign-up forms on the home page, under every article and at `/newsletter` (frequency + topics). Double
  opt-in: we email a confirmation link, and the confirm page has a button (mail scanners open links but
  don't press buttons). `/newsletter/manage?token=…` changes topics/frequency or unsubscribes; every email
  has `List-Unsubscribe` one-click headers for Gmail/Yahoo.
- **Daily digest** every morning at 07:00 IST, **weekly** on Sundays: the most-read live stories of the
  window, filtered by each subscriber's topics (topped up with the overall best when a topic is quiet).
  `.github/workflows/newsletter.yml` calls `/api/cron/newsletter` (same `SITE_URL` / `CRON_SECRET` secrets
  as the news fetch). Re-running the same day doesn't double-send.
- **Newsroom → Newsletter** (editors): subscriber counts, recent sends, a preview of this week's digest,
  and "send me a test".
- Subscriber emails live in `newsletter_subscribers`, which has no API access at all: only the server,
  with `SUPABASE_SERVICE_ROLE_KEY`, reads or writes it.
- Needs: `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY` (resend.com, free tier 3,000 emails/month) and
  `NEWSLETTER_FROM`. Until you verify a domain in Resend, the default sender `onboarding@resend.dev` can
  only email your own Resend account address, which is fine for testing.

## Ads

- `AdSlot` reserves its space up front (no layout shift) and is labelled "Advertisement". Placements: home
  (below Latest stories), article (after the story) and article sidebar, topic pages (in the list and the
  sidebar). In development you see dashed placeholders; in production nothing renders until configured.
- Setup after launch: apply to Google AdSense with the live domain, then set
  `NEXT_PUBLIC_ADSENSE_CLIENT=ca-pub-…` and one ad unit ID per placement
  (`NEXT_PUBLIC_ADSENSE_SLOT_HOME`, `_ARTICLE`, `_SIDEBAR`, `_LISTING`). `/ads.txt` is generated from the
  client ID. For visitors in the EEA, UK and Switzerland, turn on Google's consent message in AdSense →
  Privacy & messaging (a certified consent banner is required there).
- Info pages (`/about`, `/contact`, `/advertise`, `/write-for-us`, `/privacy`, `/terms`) are linked from the
  footer; AdSense reviews these. Set `NEXT_PUBLIC_CONTACT_EMAIL`, and have the privacy policy and terms
  reviewed before launch.

### Make yourself admin

Sign in once at `/login`, then run in the Supabase SQL editor:

```sql
update public.profiles set role = 'admin'
where user_id = (select id from auth.users where email = 'you@example.com');
```

## Scripts

| Script              | What it does             |
| ------------------- | ------------------------ |
| `npm run dev`       | Start the dev server     |
| `npm run build`     | Production build         |
| `npm run lint`      | ESLint                   |
| `npm run typecheck` | TypeScript, no emit      |
| `npm test`          | Vitest unit tests        |
| `npm run format`    | Prettier, write          |
| `npm run check`     | Lint + typecheck + tests |

A pre-commit hook (Husky + lint-staged) lints and formats staged files.

## Project structure

```
src/
  app/              routes, layout, global styles, favicon
  components/       shared UI (layout/, theme toggle, logo)
  lib/              site config, topics, utils, supabase clients
supabase/
  migrations/       SQL migrations (from Milestone 2)
.github/workflows/  CI
```

## Design tokens

Semantic colours (`background`, `surface`, `surface-2`, `border`, `foreground`, `muted`, `accent`,
`accent-ink`) and topic colours (`--topic-<slug>`) are CSS variables with light and dark values.
Use them as Tailwind utilities, e.g. `bg-surface text-muted border-border`, and topics with
`style={{ color: topicColor("tech") }}`.

Fonts: Space Grotesk (display), Inter (UI), Source Serif 4 (article body).

## Connecting services

1. **GitHub** — create a repo and push (see below). CI runs on every push and PR.
2. **Supabase** — create a project, then copy the URL and anon key into `.env.local`.
   Optional local CLI: `npx supabase init` and `npx supabase link --project-ref <ref>`.
3. **Vercel** — import the GitHub repo, add the same env vars (plus `NEXT_PUBLIC_SITE_URL`),
   and connect the `limepost` domain. Every PR gets a preview deployment.

## Analytics

Vercel Web Analytics and Speed Insights (`src/components/analytics.tsx`): cookieless page views, top pages, referrers,
countries and devices. Newsroom, account, sign-in and newsletter-link pages are never sent, and query
strings are stripped. Turn both on once in Vercel → project → **Analytics → Enable** and **Speed Insights → Enable**; data appears after
the next deploy. Nothing is sent in local development.

## Hosting region

`vercel.json` runs the server code in Mumbai (`bom1`), next to the Supabase database (`ap-south-1`).
Keep them in the same region: every newsroom page makes several database calls, and each one would
otherwise cross the world and back.

## Roadmap

See the blueprint doc. - **M1** foundation: app shell, tokens, dark mode, tooling, CI, Supabase clients.

- **M2** read-only blog: schema + RLS, seed data, content layer, home/topic/article/tag/author/search pages.
- **M3** SEO: sitemaps (+ Google News), robots, JSON-LD, OG images, RSS, manifest, Lighthouse CI.
- **M4** newsroom: auth (magic link, Google, GitHub), roles + RLS, editor with uploads, review workflow,
  scheduling, previews, slug redirects.
- **M5a** news aggregation: RSS sources, fetcher, news inbox, promote to draft with source credit.
- **M5b** AI drafting with Gemini: draft from inbox stories or a brief, headline options, usage limits,
  verified links and YouTube/X embeds.
- **M6** reader features: accounts page, comments + moderation, saved stories, read counts.
- **M7** newsletter (double opt-in, daily/weekly digests, Resend) and ads (AdSense slots, ads.txt), info pages.
