import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { draftFromNews } from "@/lib/ai/drafts";
import { isAiConfigured } from "@/lib/ai/gemini";
import { coverColumns, insertPostWithUniqueSlug, syncDraftTags } from "@/lib/ai/save";
import { aiUsedToday, dailyAiLimit, logAiUse, startOfTodayIst } from "@/lib/ai/usage";
import { categories, getCategory } from "@/lib/categories";
import { DEFAULT_TOPIC_INTERVAL, isTopicDue, topicRemainingMinutes } from "./schedule";
import { readLocalTopicIntervals } from "./storage";
export * from "./schedule";
import { readingTime } from "@/lib/format";
import { generateAiCover, isAiCoverConfigured } from "@/lib/images/ai-cover";
import { pickCover } from "@/lib/images/auto";
import { importSourceImage } from "@/lib/images/import";
import { fetchArticleText } from "@/lib/news/article-text";
import { rankCandidates, type Candidate } from "./pick";
import { checkDraft } from "./quality";

export type AutomationMode = "off" | "draft" | "publish";

export type AutomationSettings = {
  mode: AutomationMode;
  dailyCap: number;
  categorySlugs: string[];
  authorId: string | null;
  startHour: number;
  endHour: number;
  /** Use the source article's own lead image as the cover (opt-in; see the Automation page). */
  sourceImages: boolean;
  /** Hourly interval for each topic slug, e.g. { news: 1, tech: 2 }. Defaults to 2h. */
  topicIntervals: Record<string, number>;
};

export type DeskResult = {
  status: "off" | "idle" | "skipped" | "failed" | "drafted" | "published";
  message: string;
  postId?: string;
  newsItemId?: string;
};

const FRESH_HOURS = 8;
const MAX_FETCH_TRIES = 3;
/** Stay well inside the function's time limit (maxDuration 300 s). */
const BUDGET_MS = 240_000;

export async function loadAutomationSettings(db: SupabaseClient): Promise<AutomationSettings> {
  const { data, error } = await db
    .from("newsroom_automation")
    .select(
      "mode, daily_cap, category_slugs, author_id, start_hour, end_hour, source_images, topic_intervals",
    )
    .eq("id", 1)
    .maybeSingle();

  let row = data as {
    mode: AutomationMode;
    daily_cap: number;
    category_slugs: string[];
    author_id: string | null;
    start_hour: number;
    end_hour: number;
    source_images: boolean;
    topic_intervals?: Record<string, number> | null;
  } | null;

  // Fallback if column topic_intervals is not yet added in the database
  if (error) {
    const fallback = await db
      .from("newsroom_automation")
      .select("mode, daily_cap, category_slugs, author_id, start_hour, end_hour, source_images")
      .eq("id", 1)
      .maybeSingle();
    row = fallback.data as typeof row;
  }

  const rawIntervals = (row?.topic_intervals ?? {}) as Record<string, unknown>;
  const topicIntervals: Record<string, number> = {};
  for (const [k, v] of Object.entries(rawIntervals)) {
    const num = Number(v);
    if (!Number.isNaN(num) && num >= 1 && num <= 168) {
      topicIntervals[k] = Math.round(num);
    }
  }

  // If database didn't have topic_intervals (e.g. column not yet added to DB), check local file fallback
  if (Object.keys(topicIntervals).length === 0) {
    const local = await readLocalTopicIntervals();
    Object.assign(topicIntervals, local);
  }

  return {
    mode: row?.mode ?? "off",
    dailyCap: row?.daily_cap ?? 8,
    categorySlugs: row?.category_slugs ?? [],
    authorId: row?.author_id ?? null,
    startHour: row?.start_hour ?? 6,
    endHour: row?.end_hour ?? 23,
    sourceImages: row?.source_images ?? false,
    topicIntervals,
  };
}

const istHour = (now: Date) => new Date(now.getTime() + 5.5 * 3_600_000).getUTCHours();

/**
 * One turn of the automated news desk: picks the best fresh story, writes it from the full source
 * article, checks it, adds a cover, and saves it for review (or publishes it, in publish mode).
 * Writes at most one story per call; the scheduler calls it every 30 minutes.
 *
 * `force` (the "Run now" button) ignores working hours and spacing, but never the daily cap.
 */
export async function runAutoDesk(
  db: SupabaseClient,
  options: { force?: boolean; now?: Date } = {},
): Promise<DeskResult> {
  const now = options.now ?? new Date();
  const started = Date.now();
  const settings = await loadAutomationSettings(db);
  if (settings.mode === "off" && !options.force)
    return { status: "off", message: "Automation is switched off." };
  if (!isAiConfigured()) return { status: "skipped", message: "GEMINI_API_KEY is not set." };
  if (!settings.authorId) return { status: "skipped", message: "Choose a byline in settings." };

  const hour = istHour(now);
  if (!options.force && (hour < settings.startHour || hour >= settings.endHour))
    return { status: "idle", message: "Outside working hours." };

  const today = startOfTodayIst(now);
  const { data: todays } = await db
    .from("posts")
    .select("created_at, categories!inner(slug)")
    .eq("auto_drafted", true)
    .gte("created_at", today)
    .order("created_at", { ascending: false });
  const autoToday = (todays ?? []) as unknown as {
    created_at: string;
    categories: { slug: string };
  }[];
  if (autoToday.length >= settings.dailyCap)
    return { status: "idle", message: `Daily limit reached (${settings.dailyCap}).` };

  // Cooldown between stories: ensure at least 10 minutes between auto-drafts to avoid clustering.
  const lastAny = autoToday[0] ? Date.parse(autoToday[0].created_at) : 0;
  const MIN_COOLDOWN_MS = 10 * 60_000;
  if (!options.force && now.getTime() - lastAny < MIN_COOLDOWN_MS) {
    const waitMins = Math.max(1, Math.ceil((MIN_COOLDOWN_MS - (now.getTime() - lastAny)) / 60_000));
    return {
      status: "idle",
      message: `Cooling down after recent story; next check in about ${waitMins} min.`,
    };
  }

  // Check which topics are enabled and due according to their hourly intervals.
  const allowed = new Set(settings.categorySlugs);
  const isTopicAllowed = (slug: string) =>
    !allowed.has("__none__") && (allowed.size === 0 || allowed.has(slug));
  const activeCategories = categories.filter((c) => isTopicAllowed(c.slug));
  if (activeCategories.length === 0)
    return { status: "idle", message: "No topics are enabled for automation." };

  const fortyEightHoursAgo = new Date(now.getTime() - 48 * 3_600_000).toISOString();
  const { data: recentTopicPosts } = await db
    .from("posts")
    .select("created_at, categories!inner(slug)")
    .eq("auto_drafted", true)
    .gte("created_at", fortyEightHoursAgo)
    .order("created_at", { ascending: false });

  const lastPostTimeByTopic: Record<string, number> = {};
  for (const p of (recentTopicPosts ?? []) as unknown as {
    created_at: string;
    categories: { slug: string };
  }[]) {
    const slug = p.categories.slug;
    if (!(slug in lastPostTimeByTopic)) {
      lastPostTimeByTopic[slug] = Date.parse(p.created_at);
    }
  }

  const dueTopics = new Set<string>();
  for (const c of activeCategories) {
    const intervalHours = settings.topicIntervals[c.slug] ?? DEFAULT_TOPIC_INTERVAL;
    const lastTime = lastPostTimeByTopic[c.slug];
    if (isTopicDue(lastTime, intervalHours, now.getTime())) {
      dueTopics.add(c.slug);
    }
  }

  if (!options.force && dueTopics.size === 0) {
    let earliestRemainingMinutes = Infinity;
    let earliestTopicName = "";
    for (const c of activeCategories) {
      const intervalHours = settings.topicIntervals[c.slug] ?? DEFAULT_TOPIC_INTERVAL;
      const lastTime = lastPostTimeByTopic[c.slug];
      const remainingMin = topicRemainingMinutes(lastTime, intervalHours, now.getTime());
      if (remainingMin > 0 && remainingMin < earliestRemainingMinutes) {
        earliestRemainingMinutes = remainingMin;
        earliestTopicName = c.name;
      }
    }
    return {
      status: "idle",
      message: `Next topic (${earliestTopicName}) due in about ${earliestRemainingMinutes} min.`,
    };
  }

  const { count: attemptsToday } = await db
    .from("news_items")
    .select("id", { count: "exact", head: true })
    .gte("auto_attempted_at", today);
  if ((attemptsToday ?? 0) >= settings.dailyCap * 3)
    return { status: "idle", message: "Too many failed attempts today; trying again tomorrow." };
  if ((await aiUsedToday(db, settings.authorId)) >= dailyAiLimit())
    return { status: "idle", message: "The byline's daily AI limit is used up." };

  const freshSince = new Date(now.getTime() - FRESH_HOURS * 3_600_000).toISOString();
  const [{ data: items }, { data: pool }, { data: recentPosts }] = await Promise.all([
    db
      .from("news_items")
      .select(
        "id, title, url, summary, source_id, category_id, published_at, news_sources!inner(name, active), categories!inner(slug)",
      )
      .eq("status", "new")
      .is("post_id", null)
      .is("auto_attempted_at", null)
      .gte("published_at", freshSince)
      .lte("published_at", now.toISOString())
      .order("published_at", { ascending: false })
      .limit(200),
    db
      .from("news_items")
      .select("title, source_id")
      .gte("published_at", new Date(now.getTime() - 24 * 3_600_000).toISOString())
      .limit(1000),
    db
      .from("posts")
      .select("title")
      .gte("created_at", new Date(now.getTime() - 3 * 86_400_000).toISOString())
      .limit(300),
  ]);

  type ItemRow = {
    id: string;
    title: string;
    url: string;
    summary: string | null;
    source_id: string;
    category_id: number;
    published_at: string;
    news_sources: { name: string; active: boolean };
    categories: { slug: string };
  };
  const candidates: Candidate[] = ((items ?? []) as unknown as ItemRow[])
    .filter((r) => r.news_sources.active && /^https?:\/\//i.test(r.url))
    .filter((r) =>
      options.force ? isTopicAllowed(r.categories.slug) : dueTopics.has(r.categories.slug),
    )
    .map((r) => ({
      id: r.id,
      title: r.title,
      url: r.url,
      summary: r.summary ?? "",
      sourceId: r.source_id,
      sourceName: r.news_sources.name,
      categoryId: r.category_id,
      categorySlug: r.categories.slug,
      publishedAt: r.published_at,
    }));

  if (candidates.length === 0) {
    return {
      status: "idle",
      message: options.force
        ? "No fresh stories to write."
        : "No fresh stories to write for due topics.",
    };
  }

  const topicCountsToday: Record<string, number> = {};
  for (const p of autoToday)
    topicCountsToday[p.categories.slug] = (topicCountsToday[p.categories.slug] ?? 0) + 1;

  const ranked = rankCandidates(candidates, {
    now: now.getTime(),
    pool: ((pool ?? []) as { title: string; source_id: string }[]).map((p) => ({
      title: p.title,
      sourceId: p.source_id,
    })),
    recentPostTitles: ((recentPosts ?? []) as { title: string }[]).map((p) => p.title),
    topicCountsToday,
  });
  if (ranked.length === 0) return { status: "idle", message: "No fresh stories to write." };

  const mark = (id: string, note: string, extra: Record<string, unknown> = {}) =>
    db
      .from("news_items")
      .update({ auto_attempted_at: new Date().toISOString(), auto_note: note, ...extra })
      .eq("id", id);

  // Find a story whose full article can be read (paywalled or blocked pages are skipped).
  for (const pick of ranked.slice(0, MAX_FETCH_TRIES)) {
    if (Date.now() - started > 60_000) break;
    const article = await fetchArticleText(pick.url);
    if (!article) {
      await mark(pick.id, "Skipped: source article couldn't be read");
      continue;
    }
    return writeStory(db, settings, pick, article, started);
  }
  return {
    status: "skipped",
    message: "None of the top stories could be read; will try others next time.",
  };
}

async function writeStory(
  db: SupabaseClient,
  settings: AutomationSettings,
  pick: Candidate & { outlets: number },
  article: { text: string; image?: string },
  started: number,
): Promise<DeskResult> {
  const sourceText = article.text;
  const authorId = settings.authorId!;
  const topic = getCategory(pick.categorySlug)?.name ?? pick.categorySlug;
  const mark = (note: string, extra: Record<string, unknown> = {}) =>
    db
      .from("news_items")
      .update({ auto_attempted_at: new Date().toISOString(), auto_note: note, ...extra })
      .eq("id", pick.id);

  // Leave a trace first, so a crash or timeout shows up in Recent activity and isn't retried forever.
  await mark("Writing… (if this stays, the run timed out or crashed)");

  let draft;
  try {
    draft = await draftFromNews({
      title: pick.title,
      summary: pick.summary,
      sourceName: pick.sourceName,
      topic,
      url: pick.url,
      sourceText,
    });
  } catch (err) {
    console.error("[auto-desk] draft failed", err);
    await mark(`Failed: ${err instanceof Error ? err.message.slice(0, 160) : "AI error"}`);
    return { status: "failed", message: "The AI draft failed.", newsItemId: pick.id };
  }
  await logAiUse(db, {
    profileId: authorId,
    kind: "news",
    model: draft.model,
    newsItemId: pick.id,
  });

  const title = draft.headlines[0] ?? pick.title;
  const quality = checkDraft({ title, html: draft.html }, sourceText);
  if (!quality.ok) {
    await mark(`Rejected: ${quality.reason}`);
    return { status: "failed", message: `Draft rejected: ${quality.reason}.`, newsItemId: pick.id };
  }

  // Cover: an AI illustration first, then a free photo, if there's time left. The editor can
  // always swap it during review.
  const remaining = () => BUDGET_MS - (Date.now() - started);
  const withTimeout = <T>(p: Promise<T | null>, ms: number) =>
    Promise.race([p.catch(() => null), new Promise<null>((r) => setTimeout(() => r(null), ms))]);
  let cover = null;
  if (settings.sourceImages && article.image && remaining() > 20_000) {
    cover = await withTimeout(
      importSourceImage(db, "auto-desk", {
        url: article.image,
        sourceName: pick.sourceName,
        articleUrl: pick.url,
        title,
      }).catch((err) => {
        console.error("[auto-desk] source image failed", err);
        return null;
      }),
      Math.min(25_000, remaining() - 10_000),
    );
  }
  if (!cover && isAiCoverConfigured() && remaining() > 30_000) {
    cover = await withTimeout(
      generateAiCover(db, { idea: draft.coverIdea, title, topic }).catch((err) => {
        console.error("[auto-desk] AI cover failed", err);
        return null;
      }),
      Math.min(65_000, remaining() - 15_000),
    );
  }
  // With AI covers on, a story without one is retried later by fillMissingCovers rather than
  // getting a photo now; otherwise fall back to a free photo.
  if (!cover && !isAiCoverConfigured() && remaining() > 20_000) {
    // Imported photos go in their own storage folder (the service role writes them).
    cover = await withTimeout(
      pickCover(db, "auto-desk", { title, excerpt: draft.standfirst, topic }, { ai: false }),
      Math.min(30_000, remaining() - 10_000),
    );
  }

  const publish = settings.mode === "publish";
  const nowIso = new Date().toISOString();
  const created = await insertPostWithUniqueSlug(db, title, {
    category_id: pick.categoryId,
    author_id: authorId,
    excerpt: draft.standfirst,
    content_html: draft.html,
    reading_time: readingTime(draft.html),
    seo_title: draft.seoTitle || null,
    seo_description: draft.metaDescription || null,
    status: publish ? "published" : "in_review",
    published_at: publish ? nowIso : null,
    submitted_at: publish ? null : nowIso,
    review_note: publish
      ? null
      : `Auto-drafted from ${pick.sourceName} (${pick.outlets} outlet${pick.outlets === 1 ? "" : "s"} covering it). Check names, numbers and quotes against the source before publishing.`,
    source_type: "ai_assisted",
    source_url: pick.url,
    source_name: pick.sourceName,
    auto_drafted: true,
    cover_idea: draft.coverIdea ?? null,
    ...coverColumns(cover, title),
  });
  if (!created) {
    await mark("Failed: couldn't save the post");
    return { status: "failed", message: "Couldn't save the post.", newsItemId: pick.id };
  }

  await syncDraftTags(db, created.id, draft.tags);
  await mark(publish ? "Published automatically" : "Drafted for review", {
    status: "promoted",
    post_id: created.id,
    handled_by: authorId,
    handled_at: nowIso,
  });
  await db
    .from("ai_generations")
    .update({ post_id: created.id })
    .eq("news_item_id", pick.id)
    .is("post_id", null);

  try {
    if (publish) revalidatePath("/", "layout");
    revalidatePath("/admin", "layout");
  } catch {
    // Outside a request (tests, scripts): nothing to revalidate.
  }
  return {
    status: publish ? "published" : "drafted",
    message: `${publish ? "Published" : "Drafted"}: ${title}`,
    postId: created.id,
    newsItemId: pick.id,
  };
}
