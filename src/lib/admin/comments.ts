import { createClient } from "@/lib/supabase/server";

export type ModerationTab = "held" | "reported" | "recent" | "hidden";

export type ModerationComment = {
  id: string;
  body: string;
  status: "published" | "pending" | "hidden";
  heldReason: string | null;
  reportCount: number;
  createdAt: string;
  isReply: boolean;
  authorName: string;
  authorUsername: string;
  postTitle: string;
  postPath: string;
};

type Raw = {
  id: string;
  body: string;
  status: ModerationComment["status"];
  held_reason: string | null;
  report_count: number;
  created_at: string;
  parent_id: string | null;
  profiles: { display_name: string; username: string };
  posts: { title: string; slug: string; categories: { slug: string } };
};

const COLUMNS =
  "id, body, status, held_reason, report_count, created_at, parent_id, profiles!comments_author_id_fkey!inner(display_name, username), posts!comments_post_id_fkey!inner(title, slug, categories!inner(slug))";

/** Comments for the newsroom moderation queue. Editors only (RLS). */
export async function listModerationComments(tab: ModerationTab): Promise<ModerationComment[]> {
  const supabase = await createClient();
  let q = supabase.from("comments").select(COLUMNS);
  if (tab === "held") q = q.eq("status", "pending");
  if (tab === "hidden") q = q.eq("status", "hidden");
  if (tab === "reported")
    q = q
      .gt("report_count", 0)
      .eq("status", "published")
      .or("held_reason.is.null,held_reason.neq.approved");
  const { data, error } = await q
    .order(tab === "reported" ? "report_count" : "created_at", { ascending: false })
    .limit(100);
  if (error) throw new Error(`listModerationComments: ${error.message}`);
  return (data as unknown as Raw[]).map((r) => ({
    id: r.id,
    body: r.body,
    status: r.status,
    heldReason: r.held_reason,
    reportCount: r.report_count,
    createdAt: r.created_at,
    isReply: Boolean(r.parent_id),
    authorName: r.profiles.display_name,
    authorUsername: r.profiles.username,
    postTitle: r.posts.title,
    postPath: `/${r.posts.categories.slug}/${r.posts.slug}`,
  }));
}

/** Comments waiting for a moderator (for the nav badge). */
export async function countHeldComments(): Promise<number> {
  const supabase = await createClient();
  const { count } = await supabase
    .from("comments")
    .select("id", { count: "exact", head: true })
    .eq("status", "pending");
  return count ?? 0;
}

export type TopRead = { id: string; title: string; path: string; reads: number };

/** Most-read live posts over the last `days` days (IST). Staff only. */
export async function topReadPosts(days = 7, limit = 5): Promise<TopRead[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("top_read_posts", { p_days: days, p_limit: limit });
  if (error || !data?.length) return [];
  const rows = data as { post_id: string; reads: number }[];
  const { data: posts } = await supabase
    .from("posts")
    .select("id, title, slug, categories!inner(slug)")
    .in(
      "id",
      rows.map((r) => r.post_id),
    );
  const byId = new Map(
    (
      (posts ?? []) as unknown as {
        id: string;
        title: string;
        slug: string;
        categories: { slug: string };
      }[]
    ).map((p) => [p.id, p]),
  );
  return rows.flatMap((r) => {
    const p = byId.get(r.post_id);
    return p
      ? [
          {
            id: p.id,
            title: p.title,
            path: `/${p.categories.slug}/${p.slug}`,
            reads: Number(r.reads),
          },
        ]
      : [];
  });
}
