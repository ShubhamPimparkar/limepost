"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { coverColumns, insertPostWithUniqueSlug, syncDraftTags } from "@/lib/ai/save";
import { describeReport, draftFromBrief, draftFromNews, type AiDraft } from "@/lib/ai/drafts";
import { fetchArticleText } from "@/lib/news/article-text";
import { isAiConfigured } from "@/lib/ai/gemini";
import { aiUsedToday, dailyAiLimit, logAiUse } from "@/lib/ai/usage";
import { isStaffRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { getCategory } from "@/lib/categories";
import { pickCover } from "@/lib/images/auto";
import { importSourceImage } from "@/lib/images/import";
import { loadAutomationSettings } from "@/lib/news/auto/desk";
import { readingTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

async function staff() {
  const viewer = await getViewer();
  return viewer?.profile && isStaffRole(viewer.profile.role) ? viewer.profile : null;
}

const errorText = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong with the AI draft.";

// ---------- Inbox: promote a story with an AI-written draft ----------

export async function promoteWithAi(formData: FormData) {
  const me = await staff();
  if (!me) redirect("/login?next=/admin/inbox");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/inbox");
  if (!isAiConfigured()) redirect("/admin/inbox?error=ai-off");

  const supabase = await createClient();
  if ((await aiUsedToday(supabase, me.id)) >= dailyAiLimit())
    redirect("/admin/inbox?error=ai-limit");

  const { data } = await supabase
    .from("news_items")
    .select(
      "id, title, summary, url, post_id, category_id, news_sources!inner(name), categories!inner(slug)",
    )
    .eq("id", id.data)
    .maybeSingle();
  const item = data as unknown as {
    id: string;
    title: string;
    summary: string;
    url: string;
    post_id: string | null;
    category_id: number;
    news_sources: { name: string };
    categories: { slug: string };
  } | null;
  if (!item) redirect("/admin/inbox?error=missing");
  if (item.post_id) redirect(`/admin/posts/${item.post_id}`);

  let draft: AiDraft;
  let article: Awaited<ReturnType<typeof fetchArticleText>> = null;
  try {
    article = await fetchArticleText(item.url);
    draft = await draftFromNews({
      title: item.title,
      summary: item.summary,
      sourceName: item.news_sources.name,
      topic: getCategory(item.categories.slug)?.name ?? item.categories.slug,
      url: item.url,
      sourceText: article?.text,
    });
  } catch (err) {
    redirect(`/admin/inbox?error=ai&detail=${encodeURIComponent(errorText(err).slice(0, 200))}`);
  }

  const title = draft.headlines[0] ?? item.title;
  const userId = (await getViewer())?.userId;
  const topicName = getCategory(item.categories.slug)?.name ?? item.categories.slug;
  // The source's own lead image when an editor has switched that on in Automation…
  const { sourceImages } = await loadAutomationSettings(supabase);
  const sourceCover =
    userId && sourceImages && article?.image
      ? await Promise.race([
          importSourceImage(supabase, userId, {
            url: article.image,
            sourceName: item.news_sources.name,
            articleUrl: item.url,
            title,
          }).catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 20_000)),
        ])
      : null;
  // …otherwise a free, credited photo — best effort, never blocks the draft.
  const cover = sourceCover
    ? sourceCover
    : userId
      ? await Promise.race([
          pickCover(supabase, userId, {
            title,
            excerpt: draft.standfirst,
            topic: topicName,
          }).catch(() => null),
          new Promise<null>((resolve) => setTimeout(() => resolve(null), 25_000)),
        ])
      : null;
  const created = await insertPostWithUniqueSlug(supabase, title, {
    category_id: item.category_id,
    author_id: me.id,
    excerpt: draft.standfirst,
    content_html: draft.html,
    reading_time: readingTime(draft.html),
    seo_title: draft.seoTitle || null,
    seo_description: draft.metaDescription || null,
    status: "draft",
    source_type: "ai_assisted",
    source_url: item.url,
    source_name: item.news_sources.name,
    ...coverColumns(cover, title),
  });
  if (!created) redirect("/admin/inbox?error=promote");
  const postId = created.id;

  await syncDraftTags(supabase, postId, draft.tags);
  await Promise.all([
    supabase
      .from("news_items")
      .update({
        status: "promoted",
        post_id: postId,
        handled_by: me.id,
        handled_at: new Date().toISOString(),
      })
      .eq("id", item.id),
    logAiUse(supabase, {
      profileId: me.id,
      kind: "news",
      model: draft.model,
      newsItemId: item.id,
      postId,
    }),
  ]);
  revalidatePath("/admin", "layout");
  redirect(
    `/admin/posts/${postId}?created=ai&report=${encodeURIComponent(describeReport(draft.report))}`,
  );
}

// ---------- Editor: AI assistant panel ----------

export type AiPanelState = {
  ok: boolean;
  message: string;
  draft?: Pick<
    AiDraft,
    "headlines" | "standfirst" | "html" | "tags" | "seoTitle" | "metaDescription"
  >;
  used?: number;
  limit?: number;
} | null;

export async function generateDraft(
  _prev: AiPanelState,
  formData: FormData,
): Promise<AiPanelState> {
  const me = await staff();
  if (!me) return { ok: false, message: "Your session has expired. Sign in again." };
  if (!isAiConfigured())
    return { ok: false, message: "AI is off: add GEMINI_API_KEY to .env.local and restart." };

  const input = z
    .object({
      mode: z.enum(["brief", "source"]),
      brief: z.string().trim().max(2000),
      topic: z.string(),
      title: z.string().trim().max(200),
      sourceName: z.string().trim().max(120),
      sourceUrl: z.string().trim().max(2000),
      excerpt: z.string().trim().max(600),
      postId: z.string().uuid().optional(),
    })
    .safeParse({
      mode: formData.get("mode"),
      brief: formData.get("brief") ?? "",
      topic: formData.get("category") ?? "",
      title: formData.get("title") ?? "",
      sourceName: formData.get("sourceName") ?? "",
      sourceUrl: formData.get("sourceUrl") ?? "",
      excerpt: formData.get("excerpt") ?? "",
      postId: formData.get("id") || undefined,
    });
  if (!input.success) return { ok: false, message: "Check the brief and try again." };
  const v = input.data;
  if (v.mode === "brief" && v.brief.length < 10) {
    return { ok: false, message: "Describe the story in a sentence or two first." };
  }

  const supabase = await createClient();
  const limit = dailyAiLimit();
  const used = await aiUsedToday(supabase, me.id);
  if (used >= limit) {
    return {
      ok: false,
      message: `You've used all ${limit} AI drafts for today. The limit resets at midnight.`,
      used,
      limit,
    };
  }

  try {
    const topic = getCategory(v.topic)?.name ?? "News";
    const article = v.mode === "source" && v.sourceUrl ? await fetchArticleText(v.sourceUrl) : null;
    const draft =
      v.mode === "source" && v.sourceUrl
        ? await draftFromNews({
            title: v.title,
            summary: v.excerpt,
            sourceName: v.sourceName || "the source",
            topic,
            url: v.sourceUrl,
            sourceText: article?.text,
          })
        : await draftFromBrief({ brief: v.brief, topic, currentTitle: v.title || undefined });
    await logAiUse(supabase, {
      profileId: me.id,
      kind: v.mode === "source" ? "news" : "brief",
      model: draft.model,
      postId: v.postId,
    });
    return {
      ok: true,
      message: [
        `Draft ready (${draft.model})`,
        v.mode === "source"
          ? article
            ? "Facts taken from the full source article"
            : "Source article couldn't be read, so this uses the summary only"
          : "",
        describeReport(draft.report),
        "Review every fact and link before publishing.",
      ]
        .filter(Boolean)
        .join(" · "),
      draft: {
        headlines: draft.headlines,
        standfirst: draft.standfirst,
        html: draft.html,
        tags: draft.tags,
        seoTitle: draft.seoTitle,
        metaDescription: draft.metaDescription,
      },
      used: used + 1,
      limit,
    };
  } catch (err) {
    return { ok: false, message: errorText(err), used, limit };
  }
}
