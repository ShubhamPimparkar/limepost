import Link from "next/link";
import { redirect } from "next/navigation";
import { saveAutomation } from "./actions";
import { FillCoversForm, RunNowForm } from "./run-form";
import { TopicSchedule, type TopicStat } from "./topic-schedule";
import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { categories } from "@/lib/categories";
import { formatRelative } from "@/lib/format";
import { startOfTodayIst } from "@/lib/ai/usage";
import { isAiConfigured } from "@/lib/ai/gemini";
import { isAiCoverConfigured } from "@/lib/images/ai-cover";
import { loadAutomationSettings } from "@/lib/news/auto/desk";
import { recentCutoffIso } from "@/lib/news/auto/schedule";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Automation" };
// "Write one story now" runs the whole desk inside this page's server action.
export const maxDuration = 300;

type Props = {
  searchParams: Promise<{
    saved?: string;
    error?: string;
    detail?: string;
    pending_sql?: string;
  }>;
};

type Activity = {
  id: string;
  title: string;
  auto_note: string | null;
  auto_attempted_at: string;
  news_sources: { name: string };
  posts: { id: string; title: string; status: string } | null;
};

const card = "border-border bg-surface rounded-[var(--radius-card)] border p-5";
const input = "border-border bg-background h-11 rounded-xl border px-3 text-sm";

const MODES = [
  {
    value: "off",
    label: "Off",
    help: "Nothing is written automatically. The news inbox works as before.",
  },
  {
    value: "draft",
    label: "Auto-draft for review",
    help: "Stories are written, checked and given a cover, then wait in the Review queue for you to publish.",
  },
  {
    value: "publish",
    label: "Auto-publish",
    help: "Stories that pass every check go live straight away. Best switched on after AdSense approval.",
  },
] as const;

const ERRORS: Record<string, string> = {
  invalid: "Check the settings: the end hour must be after the start hour.",
  author: "The byline must be a staff member.",
  save: "Couldn't save. Only editors and admins can change automation.",
};

export default async function AutomationPage({ searchParams }: Props) {
  const viewer = await requireStaff("/admin/automation");
  if (!isEditorRole(viewer.profile.role)) redirect("/admin");
  const params = await searchParams;
  const supabase = await createClient();

  const fortyEightHoursAgo = recentCutoffIso(48);
  const [
    settings,
    { data: staff },
    { data: activity },
    { count: draftedToday },
    { data: recentAutoPosts },
  ] = await Promise.all([
    loadAutomationSettings(supabase),
    supabase
      .from("profiles")
      .select("id, display_name, role")
      .neq("role", "reader")
      .order("display_name"),
    supabase
      .from("news_items")
      .select(
        "id, title, auto_note, auto_attempted_at, news_sources!inner(name), posts:post_id(id, title, status)",
      )
      .not("auto_attempted_at", "is", null)
      .order("auto_attempted_at", { ascending: false })
      .limit(25),
    supabase
      .from("posts")
      .select("id", { count: "exact", head: true })
      .eq("auto_drafted", true)
      .gte("created_at", startOfTodayIst()),
    supabase
      .from("posts")
      .select("created_at, categories!inner(slug)")
      .eq("auto_drafted", true)
      .gte("created_at", fortyEightHoursAgo)
      .order("created_at", { ascending: false }),
  ]);

  const todayIso = startOfTodayIst();
  const topicStats: Record<string, TopicStat> = {};
  for (const c of categories) {
    topicStats[c.slug] = { lastDraftedAt: null, countToday: 0 };
  }
  for (const p of (recentAutoPosts ?? []) as unknown as {
    created_at: string;
    categories: { slug: string };
  }[]) {
    const slug = p.categories.slug;
    if (topicStats[slug]) {
      if (!topicStats[slug].lastDraftedAt) {
        topicStats[slug].lastDraftedAt = p.created_at;
      }
      if (p.created_at >= todayIso) {
        topicStats[slug].countToday++;
      }
    }
  }

  const setup = [
    !createAdminClient() && "SUPABASE_SERVICE_ROLE_KEY",
    !isAiConfigured() && "GEMINI_API_KEY",
    !process.env.CRON_SECRET && "CRON_SECRET",
  ].filter(Boolean);
  const aiCovers = isAiCoverConfigured();
  const chosen = new Set(settings.categorySlugs);
  const initialSelectedSlugs = chosen.has("__none__")
    ? []
    : chosen.size === 0
      ? categories.map((c) => c.slug)
      : categories.map((c) => c.slug).filter((s) => chosen.has(s));
  const rows = (activity ?? []) as unknown as Activity[];

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Automation</h1>
        <p className="text-muted mt-1 text-sm">
          The automated desk drafts or publishes fresh stories according to each topic&apos;s hourly
          schedule (e.g. every 1 or 2 hours). It checks the news inbox every 30 minutes, writes the
          best story from the source article, checks it for quality, adds a cover and SEO, and saves
          it.
        </p>
      </div>

      {setup.length > 0 ? (
        <p className="rounded-xl border border-[var(--topic-news)] p-4 text-sm">
          Needs {setup.join(", ")} in the environment before it can run.
        </p>
      ) : null}
      <p className="text-muted text-sm">
        Covers:{" "}
        {aiCovers
          ? `${settings.sourceImages ? "the source's own image when it has one, then " : ""}AI illustrations (Cloudflare FLUX.1 schnell).`
          : `${settings.sourceImages ? "the source's own image when it has one, then " : ""}free photos (Unsplash, Pexels, Openverse). Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN for AI illustrations.`}
      </p>
      {params.saved ? (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-accent-ink text-sm font-semibold">
            Settings saved.
          </p>
          {params.pending_sql ? (
            <div className="border-border bg-surface-2/60 text-muted flex flex-col gap-1.5 rounded-xl border p-3.5 text-xs">
              <p>
                <strong className="text-foreground font-semibold">Note:</strong> Topic intervals
                have been saved. To persist them in your Supabase table schema, paste and run this
                in your{" "}
                <a
                  href="https://supabase.com/dashboard/project/votbltulfdtewmipptaf/sql/new"
                  target="_blank"
                  rel="noreferrer"
                  className="text-foreground font-medium underline underline-offset-2"
                >
                  Supabase SQL Editor
                </a>
                :
              </p>
              <code className="bg-background text-foreground border-border block rounded-lg border px-3 py-2 font-mono text-[11px] select-all">
                ALTER TABLE public.newsroom_automation ADD COLUMN IF NOT EXISTS topic_intervals
                jsonb NOT NULL DEFAULT &apos;{}&apos;::jsonb;
              </code>
            </div>
          ) : null}
        </div>
      ) : null}
      {params.error ? (
        <p role="alert" className="text-sm text-[var(--topic-news)]">
          {ERRORS[params.error] ?? "Something went wrong."}
          {params.detail ? ` (${params.detail})` : null}
        </p>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={card}>
          <p className="text-muted text-xs font-semibold tracking-widest uppercase">Mode</p>
          <p className="font-display mt-1 text-2xl font-bold">
            {MODES.find((m) => m.value === settings.mode)?.label}
          </p>
        </div>
        <div className={card}>
          <p className="text-muted text-xs font-semibold tracking-widest uppercase">Today</p>
          <p className="font-display mt-1 text-2xl font-bold">
            {draftedToday ?? 0} / {settings.dailyCap}
          </p>
        </div>
        <div className={card}>
          <p className="text-muted text-xs font-semibold tracking-widest uppercase">Waiting</p>
          <p className="font-display mt-1 text-2xl font-bold">
            <Link href="/admin/review" className="hover:underline">
              Review queue →
            </Link>
          </p>
        </div>
      </div>

      <form action={saveAutomation} className={`${card} flex flex-col gap-6`}>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-2 font-semibold">Mode</legend>
          {MODES.map((m) => (
            <label key={m.value} className="flex items-start gap-3">
              <input
                type="radio"
                name="mode"
                value={m.value}
                defaultChecked={settings.mode === m.value}
                className="mt-1"
              />
              <span>
                <span className="font-medium">{m.label}</span>
                <span className="text-muted block text-sm">{m.help}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="flex flex-wrap gap-6">
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Stories per day
            <input
              type="number"
              name="dailyCap"
              min={1}
              max={30}
              defaultValue={settings.dailyCap}
              className={`${input} w-28`}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Working hours (IST) from
            <input
              type="number"
              name="startHour"
              min={0}
              max={23}
              defaultValue={settings.startHour}
              className={`${input} w-28`}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            until
            <input
              type="number"
              name="endHour"
              min={1}
              max={24}
              defaultValue={settings.endHour}
              className={`${input} w-28`}
            />
          </label>
          <label className="flex flex-col gap-1.5 text-sm font-medium">
            Byline
            <select name="authorId" defaultValue={settings.authorId ?? ""} className={input}>
              {((staff ?? []) as { id: string; display_name: string }[]).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <TopicSchedule
          categories={categories}
          initialSelectedSlugs={initialSelectedSlugs}
          initialIntervals={settings.topicIntervals}
          topicStats={topicStats}
        />

        <fieldset className="border-border rounded-xl border p-4">
          <legend className="px-1 text-sm font-medium">Cover images</legend>
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              name="sourceImages"
              defaultChecked={settings.sourceImages}
              className="mt-1"
            />
            <span>
              <span className="font-medium">Use the source article&apos;s own cover image</span>
              <span className="text-muted block text-sm">
                Copies the outlet&apos;s lead image (credited &ldquo;Image: Outlet&rdquo; and linked
                to their story) for auto drafts and AI promotes from the inbox. Falls back to an AI
                illustration or free photo when there isn&apos;t one. These images usually belong to
                the outlet or a photo agency (Reuters, AP, Getty, PTI) and a credit is not a
                licence: you take on the risk of copyright claims, takedowns and AdSense policy
                strikes.
              </span>
            </span>
          </label>
        </fieldset>

        <div>
          <button className="bg-accent text-accent-foreground h-11 rounded-full px-6 text-sm font-semibold">
            Save settings
          </button>
        </div>
      </form>

      <section className={`${card} flex flex-col gap-3`}>
        <h2 className="font-display text-xl font-semibold">Try it</h2>
        <p className="text-muted text-sm">
          Writes the best story right now, whatever the mode or time, and follows the mode for where
          it goes (Review queue, or live in auto-publish). Counts towards today&apos;s limit.
        </p>
        <RunNowForm />
        {aiCovers ? <FillCoversForm /> : null}
      </section>

      <section className={card}>
        <h2 className="font-display mb-3 text-xl font-semibold">Recent activity</h2>
        {rows.length === 0 ? (
          <p className="text-muted text-sm">Nothing yet.</p>
        ) : (
          <ul className="divide-border divide-y">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-0.5 py-3 text-sm">
                <span className="text-muted text-xs">
                  {formatRelative(r.auto_attempted_at)} · {r.news_sources.name} ·{" "}
                  {r.auto_note ?? ""}
                </span>
                {r.posts ? (
                  <Link href={`/admin/posts/${r.posts.id}`} className="font-medium hover:underline">
                    {r.posts.title}{" "}
                    <span className="text-muted font-normal">
                      ({r.posts.status.replace("_", " ")})
                    </span>
                  </Link>
                ) : (
                  <span>{r.title}</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
