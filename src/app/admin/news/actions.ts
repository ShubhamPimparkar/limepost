"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { slugify } from "@/lib/admin/text";
import { isEditorRole, isStaffRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { getCategory } from "@/lib/categories";
import { readingTime } from "@/lib/format";
import { fetchSources, previewFeed, type FetchSummary } from "@/lib/news/fetcher";
import { isAllowedFeedUrl } from "@/lib/news/parse";
import { escapeXml as escapeHtml } from "@/lib/seo/rss";
import { createClient } from "@/lib/supabase/server";

async function requireRole(kind: "staff" | "editor") {
  const viewer = await getViewer();
  const role = viewer?.profile?.role;
  const ok = kind === "editor" ? isEditorRole(role) : isStaffRole(role);
  return ok && viewer?.profile ? viewer.profile : null;
}

// ---------- Fetch now ----------

export type FetchState = { ok: boolean; message: string; summary?: FetchSummary } | null;

export async function fetchNow(_prev: FetchState, formData: FormData): Promise<FetchState> {
  if (!(await requireRole("editor"))) return { ok: false, message: "Only editors can fetch news." };
  const sourceId = z.string().uuid().safeParse(formData.get("sourceId"));
  try {
    const summary = await fetchSources(
      await createClient(),
      sourceId.success ? { sourceId: sourceId.data } : {},
    );
    revalidatePath("/admin", "layout");
    const failed = summary.failed
      ? ` ${summary.failed} source${summary.failed === 1 ? "" : "s"} failed — see Sources.`
      : "";
    return {
      ok: summary.failed < summary.sources || summary.sources === 0,
      message: `${summary.added} new ${summary.added === 1 ? "story" : "stories"} from ${summary.sources} source${summary.sources === 1 ? "" : "s"}.${failed}`,
      summary,
    };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : "Fetch failed." };
  }
}

// ---------- Inbox actions ----------

const itemId = (fd: FormData) => z.string().uuid().safeParse(fd.get("id"));

export async function dismissItem(formData: FormData) {
  const me = await requireRole("staff");
  const id = itemId(formData);
  if (!me || !id.success) return;
  const supabase = await createClient();
  await supabase
    .from("news_items")
    .update({ status: "dismissed", handled_by: me.id, handled_at: new Date().toISOString() })
    .eq("id", id.data)
    .eq("status", "new");
  revalidatePath("/admin", "layout");
}

export async function restoreItem(formData: FormData) {
  const me = await requireRole("staff");
  const id = itemId(formData);
  if (!me || !id.success) return;
  const supabase = await createClient();
  await supabase
    .from("news_items")
    .update({ status: "new", handled_by: null, handled_at: null })
    .eq("id", id.data)
    .eq("status", "dismissed");
  revalidatePath("/admin", "layout");
}

/** Creates a draft from an inbox item, credits the source, and opens it in the editor. */
export async function promoteItem(formData: FormData) {
  const me = await requireRole("staff");
  const id = itemId(formData);
  if (!me) redirect("/login?next=/admin/inbox");
  if (!id.success) redirect("/admin/inbox");
  const supabase = await createClient();

  const { data } = await supabase
    .from("news_items")
    .select("id, title, summary, url, status, post_id, category_id, news_sources!inner(name)")
    .eq("id", id.data)
    .maybeSingle();
  const item = data as unknown as {
    id: string;
    title: string;
    summary: string;
    url: string;
    status: string;
    post_id: string | null;
    category_id: number;
    news_sources: { name: string };
  } | null;
  if (!item) redirect("/admin/inbox?error=missing");
  if (item.post_id) redirect(`/admin/posts/${item.post_id}`);

  const title = item.title.length >= 5 ? item.title.slice(0, 200) : `${item.title} — update`;
  const html = item.summary ? `<p>${escapeHtml(item.summary)}</p>` : "";
  const base = slugify(title).slice(0, 80).replace(/-+$/, "") || "story";

  let postId: string | null = null;
  for (let attempt = 0; attempt < 6 && !postId; attempt++) {
    const slug =
      attempt === 0
        ? base
        : attempt < 5
          ? `${base}-${attempt + 1}`
          : `${base}-${crypto.randomUUID().slice(0, 6)}`;
    const { data: created, error } = await supabase
      .from("posts")
      .insert({
        title,
        slug,
        category_id: item.category_id,
        author_id: me.id,
        excerpt: item.summary.slice(0, 300),
        content_html: html,
        reading_time: readingTime(html),
        status: "draft",
        source_type: "aggregated",
        source_url: item.url,
        source_name: item.news_sources.name,
      })
      .select("id")
      .single();
    if (!error) postId = (created as { id: string }).id;
    else if (error.code !== "23505") redirect(`/admin/inbox?error=promote`);
  }
  if (!postId) redirect(`/admin/inbox?error=promote`);

  await supabase
    .from("news_items")
    .update({
      status: "promoted",
      post_id: postId,
      handled_by: me.id,
      handled_at: new Date().toISOString(),
    })
    .eq("id", item.id);
  revalidatePath("/admin", "layout");
  redirect(`/admin/posts/${postId}?created=1`);
}

// ---------- Sources ----------

export type SourceState = { ok: boolean; message: string } | null;

const NewSource = z.object({
  name: z.string().trim().min(2, "Give the source a name.").max(80),
  feedUrl: z
    .string()
    .trim()
    .url("Enter the full feed URL, starting with https://")
    .refine(isAllowedFeedUrl, "Use a public http(s) feed address."),
  category: z.string().refine((s) => Boolean(getCategory(s)), "Pick a topic."),
});

export async function addSource(_prev: SourceState, formData: FormData): Promise<SourceState> {
  if (!(await requireRole("editor")))
    return { ok: false, message: "Only editors can add sources." };
  const parsed = NewSource.safeParse({
    name: formData.get("name"),
    feedUrl: formData.get("feedUrl"),
    category: formData.get("category"),
  });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };

  // Make sure it really is a feed before saving it.
  let siteUrl: string | null = null;
  let found = 0;
  try {
    const feed = await previewFeed(parsed.data.feedUrl);
    siteUrl = feed.siteUrl;
    found = feed.entries.length;
  } catch (err) {
    return {
      ok: false,
      message: `Couldn't read that feed: ${err instanceof Error ? err.message : "unknown error"}`,
    };
  }

  const supabase = await createClient();
  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("slug", parsed.data.category)
    .single();
  const { error } = await supabase.from("news_sources").insert({
    name: parsed.data.name,
    feed_url: parsed.data.feedUrl,
    site_url: siteUrl,
    category_id: (category as { id: number }).id,
  });
  if (error) {
    return {
      ok: false,
      message:
        error.code === "23505"
          ? "That feed is already a source."
          : `Couldn't save: ${error.message}`,
    };
  }
  revalidatePath("/admin/sources");
  return {
    ok: true,
    message: `Added ${parsed.data.name} — ${found} stories in the feed right now. Run “Fetch now” to pull them in.`,
  };
}

export async function toggleSource(formData: FormData) {
  if (!(await requireRole("editor"))) return;
  const id = itemId(formData);
  if (!id.success) return;
  const active = formData.get("active") === "true";
  const supabase = await createClient();
  await supabase.from("news_sources").update({ active }).eq("id", id.data);
  revalidatePath("/admin/sources");
}

export async function deleteSource(formData: FormData) {
  if (!(await requireRole("editor"))) return;
  const id = itemId(formData);
  if (!id.success) return;
  const supabase = await createClient();
  await supabase.from("news_sources").delete().eq("id", id.data);
  revalidatePath("/admin", "layout");
}
