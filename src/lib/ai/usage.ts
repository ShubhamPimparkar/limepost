import type { SupabaseClient } from "@supabase/supabase-js";

export const dailyAiLimit = () =>
  Math.max(1, Number.parseInt(process.env.AI_DAILY_LIMIT ?? "25", 10) || 25);

/** Start of today in India, as an ISO timestamp (limits reset at midnight IST). */
export function startOfTodayIst(now: Date = new Date()): string {
  const ist = new Date(now.getTime() + 5.5 * 3600_000);
  ist.setUTCHours(0, 0, 0, 0);
  return new Date(ist.getTime() - 5.5 * 3600_000).toISOString();
}

export async function aiUsedToday(db: SupabaseClient, profileId: string): Promise<number> {
  const { count } = await db
    .from("ai_generations")
    .select("id", { count: "exact", head: true })
    .eq("profile_id", profileId)
    .gte("created_at", startOfTodayIst());
  return count ?? 0;
}

export async function logAiUse(
  db: SupabaseClient,
  row: {
    profileId: string;
    kind: "news" | "brief" | "rewrite";
    model: string;
    newsItemId?: string;
    postId?: string;
  },
) {
  await db.from("ai_generations").insert({
    profile_id: row.profileId,
    kind: row.kind,
    model: row.model,
    news_item_id: row.newsItemId ?? null,
    post_id: row.postId ?? null,
  });
}
