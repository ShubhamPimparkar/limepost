import type { PostSummary } from "@/lib/content";
import { SUMMARY_COLUMNS, toSummary, type SummaryRow } from "@/lib/content/supabase";
import { createAdminClient } from "@/lib/supabase/admin";
import { getPublicClient } from "@/lib/supabase/public";
import { sendBatch, type Email } from "./resend";
import { links, unsubscribeHeaders, type Frequency } from "./subscribers";
import { digestEmail } from "./templates";

const DAY = 86_400_000;
const settings: Record<Frequency, { window: number; minGap: number; size: number }> = {
  daily: { window: 1 * DAY, minGap: 20 * 3_600_000, size: 6 },
  weekly: { window: 7 * DAY, minGap: 6 * DAY, size: 8 },
};

/** Weekly digests go out on Sundays (India time). */
export function dueKinds(now: Date): Frequency[] {
  const weekday = new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    timeZone: "Asia/Kolkata",
  }).format(now);
  return weekday === "Sun" ? ["daily", "weekly"] : ["daily"];
}

/** Live stories from the window, most read first. */
export async function candidatePosts(kind: Frequency, now = new Date()): Promise<PostSummary[]> {
  const since = new Date(now.getTime() - settings[kind].window).toISOString();
  const { data, error } = await getPublicClient()
    .from("posts")
    .select(SUMMARY_COLUMNS)
    .in("status", ["published", "scheduled"])
    .lte("published_at", now.toISOString())
    .gte("published_at", since)
    .order("view_count", { ascending: false })
    .order("published_at", { ascending: false })
    .limit(80);
  if (error) throw new Error(`candidatePosts: ${error.message}`);
  return (data as unknown as SummaryRow[]).map(toSummary);
}

/** The stories one subscriber gets: their topics first, topped up with the overall best. */
export function pickFor(posts: PostSummary[], topics: string[], size: number): PostSummary[] {
  if (topics.length === 0) return posts.slice(0, size);
  const mine = posts.filter((p) => topics.includes(p.categorySlug));
  if (mine.length >= Math.min(3, size)) return mine.slice(0, size);
  const rest = posts.filter((p) => !topics.includes(p.categorySlug));
  return [...mine, ...rest].slice(0, size);
}

type Due = { id: string; email: string; topics: string[]; token: string };

export type DigestRun = {
  kind: Frequency;
  posts: number;
  recipients: number;
  failed: number;
  skipped: number;
  errors: string[];
};

/** Sends one digest kind to everyone who is due. Safe to call more than once a day. */
export async function sendDigest(kind: Frequency, now = new Date()): Promise<DigestRun> {
  const db = createAdminClient();
  if (!db) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  const { minGap, size } = settings[kind];
  const run: DigestRun = { kind, posts: 0, recipients: 0, failed: 0, skipped: 0, errors: [] };

  const posts = await candidatePosts(kind, now);
  run.posts = posts.length;
  const { data: log } = await db
    .from("newsletter_sends")
    .insert({ kind, post_count: posts.length })
    .select("id")
    .single();

  if (posts.length > 0) {
    const cutoff = new Date(now.getTime() - minGap).toISOString();
    // Sent rows drop out of the filter, so always read the first page again (max 50 rounds).
    for (let round = 0; round < 50; round++) {
      const { data, error } = await db
        .from("newsletter_subscribers")
        .select("id, email, topics, token")
        .eq("status", "active")
        .eq("frequency", kind)
        .or(`last_sent_at.is.null,last_sent_at.lt.${cutoff}`)
        .order("id")
        .limit(500);
      if (error) {
        run.errors.push(error.message);
        break;
      }
      const due = data as Due[];
      if (due.length === 0) break;

      const emails: { id: string; email: Email }[] = [];
      for (const sub of due) {
        const picked = pickFor(posts, sub.topics, size);
        if (picked.length === 0) {
          run.skipped++;
          continue;
        }
        const l = links(sub.token);
        const mail = digestEmail({
          kind,
          posts: picked,
          manageUrl: l.manageUrl,
          unsubscribeUrl: l.unsubscribeUrl,
          now,
        });
        emails.push({
          id: sub.id,
          email: { to: sub.email, ...mail, headers: unsubscribeHeaders(sub.token) },
        });
      }

      for (let i = 0; i < emails.length; i += 100) {
        const chunk = emails.slice(i, i + 100);
        const result = await sendBatch(chunk.map((c) => c.email));
        run.recipients += result.sent;
        run.failed += result.failed;
        run.errors.push(...result.errors);
        if (result.sent > 0) {
          await db
            .from("newsletter_subscribers")
            .update({ last_sent_at: now.toISOString() })
            .in(
              "id",
              chunk.map((c) => c.id),
            );
        }
      }
      // Failed rows stay due: stop rather than loop on them (the next run retries).
      if (due.length < 500 || run.failed > 0 || emails.length === 0) break;
    }
  }

  if (log) {
    await db
      .from("newsletter_sends")
      .update({
        finished_at: new Date().toISOString(),
        recipients: run.recipients,
        failed: run.failed,
        note:
          run.errors[0]?.slice(0, 300) ??
          (posts.length === 0 ? "No new stories in the window" : null),
      })
      .eq("id", (log as { id: string }).id);
  }
  return run;
}
