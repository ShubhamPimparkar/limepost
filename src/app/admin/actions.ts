"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { sanitizePostHtml } from "@/lib/admin/sanitize";
import { deriveExcerpt, parseTags } from "@/lib/admin/text";
import { nextState, type Intent, type PostStatus } from "@/lib/admin/workflow";
import { isAdminRole, isEditorRole, isStaffRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { getCategory } from "@/lib/categories";
import { readingTime } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type SaveState = { ok: boolean; message: string; field?: string } | null;

const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const PostForm = z.object({
  id: z.string().uuid().optional(),
  title: z.string().trim().min(5, "Title needs at least 5 characters.").max(200),
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(SLUG, "Slug can only use lowercase letters, numbers and single hyphens.")
    .refine((s) => s !== "page", "That slug is reserved."),
  category: z.string().refine((s) => Boolean(getCategory(s)), "Pick a topic."),
  excerpt: z.string().trim().max(300),
  contentHtml: z.string().max(300_000),
  contentJson: z.string().max(600_000).optional(),
  coverImage: z.union([z.literal(""), z.string().url().startsWith("https://")]),
  coverAlt: z.string().trim().max(200),
  coverCredit: z.string().trim().max(300),
  coverCreditUrl: z.union([
    z.literal(""),
    z.string().trim().url().startsWith("https://").max(2000),
  ]),
  coverLicenseUrl: z.union([
    z.literal(""),
    z.string().trim().url().startsWith("https://").max(2000),
  ]),
  tags: z.string().max(500),
  seoTitle: z.string().trim().max(70),
  seoDescription: z.string().trim().max(160),
  featured: z.boolean(),
  intent: z.enum(["save", "submit", "publish", "schedule", "request_changes", "unpublish"]),
  scheduledAt: z.string().optional(),
  reviewNote: z.string().trim().max(1000).optional(),
});

const str = (fd: FormData, key: string) => {
  const v = fd.get(key);
  return typeof v === "string" ? v : "";
};

const messages: Record<Intent, string> = {
  save: "Saved.",
  submit: "Submitted for review. An editor will take a look.",
  publish: "Published. It's live on the site.",
  schedule: "Scheduled. It will go live at the time you picked.",
  request_changes: "Sent back to the author with your note.",
  unpublish: "Unpublished. The post is a draft again.",
};

export async function savePost(_prev: SaveState, formData: FormData): Promise<SaveState> {
  const viewer = await getViewer();
  if (!viewer?.profile || !isStaffRole(viewer.profile.role)) {
    return { ok: false, message: "Your session has expired. Sign in again." };
  }
  const role = viewer.profile.role;

  const parsed = PostForm.safeParse({
    id: str(formData, "id") || undefined,
    title: str(formData, "title"),
    slug: str(formData, "slug"),
    category: str(formData, "category"),
    excerpt: str(formData, "excerpt"),
    contentHtml: str(formData, "contentHtml"),
    contentJson: str(formData, "contentJson") || undefined,
    coverImage: str(formData, "coverImage"),
    coverAlt: str(formData, "coverAlt"),
    coverCredit: str(formData, "coverCredit"),
    coverCreditUrl: str(formData, "coverCreditUrl"),
    coverLicenseUrl: str(formData, "coverLicenseUrl"),
    tags: str(formData, "tags"),
    seoTitle: str(formData, "seoTitle"),
    seoDescription: str(formData, "seoDescription"),
    featured: formData.get("featured") === "on",
    intent: str(formData, "intent") || "save",
    scheduledAt: str(formData, "scheduledAt") || undefined,
    reviewNote: str(formData, "reviewNote") || undefined,
  });
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return {
      ok: false,
      message: issue?.message ?? "Check the form.",
      field: issue?.path.join("."),
    };
  }
  const input = parsed.data;
  if (input.coverImage && !input.coverAlt) {
    return {
      ok: false,
      message: "Describe the cover image (alt text) for screen readers and search.",
      field: "coverAlt",
    };
  }

  const supabase = await createClient();

  // Current state, for the workflow and for redirects/revalidation.
  type Existing = { status: PostStatus; published_at: string | null; featured: boolean };
  let existing: Existing | null = null;
  if (input.id) {
    const { data } = await supabase
      .from("posts")
      .select("status, published_at, featured")
      .eq("id", input.id)
      .maybeSingle();
    if (!data) return { ok: false, message: "This post no longer exists, or you can't edit it." };
    existing = data as unknown as Existing;
  }

  const transition = nextState({
    role,
    intent: input.intent,
    current: existing?.status ?? null,
    currentPublishedAt: existing?.published_at ?? null,
    scheduledAt: input.scheduledAt,
  });
  if ("error" in transition) return { ok: false, message: transition.error };

  if (
    (transition.status === "published" || transition.status === "scheduled") &&
    !input.contentHtml.replace(/<[^>]+>/g, "").trim()
  ) {
    return { ok: false, message: "Write the story before publishing it.", field: "contentHtml" };
  }

  const { data: category } = await supabase
    .from("categories")
    .select("id")
    .eq("slug", input.category)
    .single();
  if (!category) return { ok: false, message: "That topic doesn't exist.", field: "category" };

  let contentJson: unknown = null;
  if (input.contentJson) {
    try {
      contentJson = JSON.parse(input.contentJson);
    } catch {
      contentJson = null;
    }
  }

  const html = sanitizePostHtml(input.contentHtml);
  const row = {
    title: input.title,
    slug: input.slug,
    category_id: (category as { id: number }).id,
    excerpt: input.excerpt || deriveExcerpt(html),
    content_html: html,
    content_json: contentJson,
    cover_image: input.coverImage || null,
    cover_alt: input.coverImage ? input.coverAlt : null,
    cover_credit: input.coverImage ? input.coverCredit || null : null,
    cover_credit_url: input.coverImage ? input.coverCreditUrl || null : null,
    cover_license_url: input.coverImage ? input.coverLicenseUrl || null : null,
    status: transition.status,
    published_at: transition.publishedAt,
    reading_time: readingTime(html),
    seo_title: input.seoTitle || null,
    seo_description: input.seoDescription || null,
    featured: isEditorRole(role) ? input.featured : (existing?.featured ?? false),
    ...(formData.get("aiAssisted") === "1" ? { source_type: "ai_assisted" as const } : {}),
    ...(input.intent === "submit"
      ? { submitted_at: new Date().toISOString(), review_note: null }
      : {}),
    ...(input.intent === "request_changes" ? { review_note: input.reviewNote ?? null } : {}),
  };

  let postId = input.id;
  if (postId) {
    const { error } = await supabase.from("posts").update(row).eq("id", postId);
    if (error) return dbError(error);
  } else {
    const { data, error } = await supabase
      .from("posts")
      .insert({ ...row, author_id: viewer.profile.id })
      .select("id")
      .single();
    if (error) return dbError(error);
    postId = (data as { id: string }).id;
  }

  const tagError = await syncTags(postId, input.tags);
  if (tagError) return { ok: false, message: tagError, field: "tags" };

  const wasLive = existing?.status === "published" || existing?.status === "scheduled";
  const isLive = transition.status === "published" || transition.status === "scheduled";
  if (wasLive || isLive) revalidatePath("/", "layout");
  revalidatePath("/admin", "layout");

  if (!input.id) redirect(`/admin/posts/${postId}?created=1`);
  return { ok: true, message: messages[input.intent] };
}

function dbError(error: { code?: string; message: string }): SaveState {
  if (error.code === "23505")
    return { ok: false, message: "Another post already uses that slug.", field: "slug" };
  if (error.code === "42501")
    return { ok: false, message: "You don't have permission to make that change." };
  return { ok: false, message: `Couldn't save: ${error.message}` };
}

async function syncTags(postId: string, raw: string): Promise<string | null> {
  const supabase = await createClient();
  const wanted = parseTags(raw);

  if (wanted.length > 0) {
    const { data: found } = await supabase
      .from("tags")
      .select("slug")
      .in(
        "slug",
        wanted.map((t) => t.slug),
      );
    const have = new Set(((found ?? []) as { slug: string }[]).map((t) => t.slug));
    const missing = wanted.filter((t) => !have.has(t.slug));
    if (missing.length > 0) {
      const { error } = await supabase.from("tags").insert(missing);
      if (error && error.code !== "23505") return `Couldn't create tags: ${error.message}`;
    }
  }

  const { error: delError } = await supabase.from("post_tags").delete().eq("post_id", postId);
  if (delError) return `Couldn't update tags: ${delError.message}`;
  if (wanted.length === 0) return null;

  const { data: tagRows } = await supabase
    .from("tags")
    .select("id")
    .in(
      "slug",
      wanted.map((t) => t.slug),
    );
  const links = ((tagRows ?? []) as { id: string }[]).map((t) => ({
    post_id: postId,
    tag_id: t.id,
  }));
  if (links.length === 0) return null;
  const { error } = await supabase.from("post_tags").insert(links);
  return error ? `Couldn't update tags: ${error.message}` : null;
}

export async function deletePost(formData: FormData) {
  const viewer = await getViewer();
  if (!viewer?.profile || !isStaffRole(viewer.profile.role)) redirect("/login?next=/admin");
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) redirect("/admin/posts");

  const supabase = await createClient();
  const { data } = await supabase.from("posts").select("status").eq("id", id.data).maybeSingle();
  const { error } = await supabase.from("posts").delete().eq("id", id.data);
  if (error) redirect(`/admin/posts/${id.data}?error=delete`);

  const status = (data as { status: PostStatus } | null)?.status;
  if (status === "published" || status === "scheduled") revalidatePath("/", "layout");
  redirect("/admin/posts?deleted=1");
}

export async function updateUserRole(formData: FormData) {
  const viewer = await getViewer();
  if (!viewer?.profile || !isAdminRole(viewer.profile.role)) redirect("/admin");
  const input = z
    .object({ id: z.string().uuid(), role: z.enum(["reader", "author", "editor", "admin"]) })
    .safeParse({ id: formData.get("id"), role: formData.get("role") });
  if (!input.success) redirect("/admin/users?error=1");
  if (input.data.id === viewer.profile.id && input.data.role !== "admin") {
    redirect("/admin/users?error=self"); // don't lock yourself out
  }
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ role: input.data.role })
    .eq("id", input.data.id);
  if (error) redirect("/admin/users?error=1");
  revalidatePath("/admin/users");
  redirect("/admin/users?saved=1");
}
