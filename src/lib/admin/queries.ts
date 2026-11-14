import { notFound, redirect } from "next/navigation";
import { isStaffRole } from "@/lib/auth/roles";
import { getViewer, type Viewer, type ViewerProfile } from "@/lib/auth/viewer";
import { POST_COLUMNS, toPost, type PostRow } from "@/lib/content/supabase";
import type { Post } from "@/lib/content";
import { createClient } from "@/lib/supabase/server";
import type { PostStatus } from "./workflow";

export type StaffViewer = Viewer & { profile: ViewerProfile };

/** For admin pages: signed-in staff or bounce. RLS still decides what each query returns. */
export async function requireStaff(next = "/admin"): Promise<StaffViewer> {
  const viewer = await getViewer();
  if (!viewer) redirect(`/login?next=${encodeURIComponent(next)}`);
  if (!viewer.profile || !isStaffRole(viewer.profile.role)) redirect("/newsroom-access");
  return viewer as StaffViewer;
}

export type AdminPostRow = {
  id: string;
  title: string;
  slug: string;
  status: PostStatus;
  categorySlug: string;
  authorName: string;
  updatedAt: string;
  publishedAt: string | null;
  submittedAt: string | null;
  views: number;
};

type RawListRow = {
  id: string;
  title: string;
  slug: string;
  status: PostStatus;
  updated_at: string;
  published_at: string | null;
  submitted_at: string | null;
  view_count: number;
  categories: { slug: string };
  profiles: { display_name: string };
};

const LIST_COLUMNS =
  "id, title, slug, status, updated_at, published_at, submitted_at, view_count, categories!inner(slug), profiles!posts_author_id_fkey!inner(display_name)";

const toListRow = (r: RawListRow): AdminPostRow => ({
  id: r.id,
  title: r.title,
  slug: r.slug,
  status: r.status,
  categorySlug: r.categories.slug,
  authorName: r.profiles.display_name,
  updatedAt: r.updated_at,
  publishedAt: r.published_at,
  submittedAt: r.submitted_at,
  views: r.view_count,
});

export async function listAdminPosts(options: {
  status?: PostStatus;
  authorId?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}): Promise<{ rows: AdminPostRow[]; total: number }> {
  const { status, authorId, query, page = 1, pageSize = 25 } = options;
  const supabase = await createClient();
  let q = supabase.from("posts").select(LIST_COLUMNS, { count: "exact" });
  if (status) q = q.eq("status", status);
  if (authorId) q = q.eq("author_id", authorId);
  if (query) q = q.ilike("title", `%${query.replace(/[%_]/g, "")}%`);
  const from = (page - 1) * pageSize;
  const { data, error, count } = await q
    .order("updated_at", { ascending: false })
    .range(from, from + pageSize - 1);
  if (error) throw new Error(`listAdminPosts: ${error.message}`);
  return { rows: (data as unknown as RawListRow[]).map(toListRow), total: count ?? 0 };
}

/** Count of posts per status that this viewer can see. */
export async function countByStatus(authorId?: string): Promise<Record<PostStatus, number>> {
  const supabase = await createClient();
  const statuses: PostStatus[] = ["draft", "in_review", "scheduled", "published", "archived"];
  const counts = await Promise.all(
    statuses.map(async (status) => {
      let q = supabase
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("status", status);
      if (authorId) q = q.eq("author_id", authorId);
      const { count } = await q;
      return [status, count ?? 0] as const;
    }),
  );
  return Object.fromEntries(counts) as Record<PostStatus, number>;
}

export type EditablePost = {
  id: string;
  title: string;
  slug: string;
  categorySlug: string;
  excerpt: string;
  contentHtml: string;
  contentJson: unknown;
  coverImage: string | null;
  coverAlt: string | null;
  status: PostStatus;
  featured: boolean;
  publishedAt: string | null;
  seoTitle: string | null;
  seoDescription: string | null;
  reviewNote: string | null;
  sourceName: string | null;
  sourceUrl: string | null;
  sourceType: string;
  coverCredit: string | null;
  coverCreditUrl: string | null;
  coverLicenseUrl: string | null;
  authorId: string;
  authorName: string;
  tags: string;
};

type RawEditable = {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content_html: string;
  content_json: unknown;
  cover_image: string | null;
  cover_alt: string | null;
  status: PostStatus;
  featured: boolean;
  published_at: string | null;
  seo_title: string | null;
  seo_description: string | null;
  review_note: string | null;
  source_name: string | null;
  source_url: string | null;
  source_type: string;
  cover_credit: string | null;
  cover_credit_url: string | null;
  cover_license_url: string | null;
  author_id: string;
  categories: { slug: string };
  profiles: { display_name: string };
  tags: { name: string }[];
};

export async function getEditablePost(id: string): Promise<EditablePost> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select(
      "id, title, slug, excerpt, content_html, content_json, cover_image, cover_alt, status, featured, published_at, seo_title, seo_description, review_note, source_name, source_url, source_type, cover_credit, cover_credit_url, cover_license_url, author_id, categories!inner(slug), profiles!posts_author_id_fkey!inner(display_name), tags(name)",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getEditablePost: ${error.message}`);
  if (!data) notFound();
  const r = data as unknown as RawEditable;
  return {
    id: r.id,
    title: r.title,
    slug: r.slug,
    categorySlug: r.categories.slug,
    excerpt: r.excerpt,
    contentHtml: r.content_html,
    contentJson: r.content_json,
    coverImage: r.cover_image,
    coverAlt: r.cover_alt,
    status: r.status,
    featured: r.featured,
    publishedAt: r.published_at,
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    reviewNote: r.review_note,
    sourceName: r.source_name,
    sourceUrl: r.source_url,
    sourceType: r.source_type,
    coverCredit: r.cover_credit,
    coverCreditUrl: r.cover_credit_url,
    coverLicenseUrl: r.cover_license_url,
    authorId: r.author_id,
    authorName: r.profiles.display_name,
    tags: (r.tags ?? []).map((t) => t.name).join(", "),
  };
}

/** Any post the viewer may see (drafts included), shaped like a public Post for previews. */
export async function getPreviewPost(id: string): Promise<Post> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("posts")
    .select(POST_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(`getPreviewPost: ${error.message}`);
  if (!data) notFound();
  const post = toPost(data as unknown as PostRow);
  // Drafts have no publish date yet; show "now" in the preview.
  return {
    ...post,
    publishedAt: post.publishedAt ?? new Date().toISOString(),
    updatedAt: post.updatedAt,
  };
}

export type UserRow = {
  id: string;
  username: string;
  displayName: string;
  role: ViewerProfile["role"];
  createdAt: string;
};

export async function listUsers(): Promise<UserRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("id, username, display_name, role, created_at")
    .not("user_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`listUsers: ${error.message}`);
  return (
    data as {
      id: string;
      username: string;
      display_name: string;
      role: UserRow["role"];
      created_at: string;
    }[]
  ).map((r) => ({
    id: r.id,
    username: r.username,
    displayName: r.display_name,
    role: r.role,
    createdAt: r.created_at,
  }));
}
