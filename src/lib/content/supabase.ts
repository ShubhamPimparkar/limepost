import { getPublicClient } from "@/lib/supabase/public";
import type { Author, ContentRepository, Paginated, Post, PostSummary, Tag } from "./types";

/**
 * Supabase backend. Reads go through RLS as the anon role, so only published posts are visible.
 * Row types are written by hand until we generate database types (`supabase gen types`).
 */
type AuthorRow = {
  username: string;
  display_name: string;
  bio: string | null;
  avatar_url: string | null;
};

export type SummaryRow = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  cover_image: string | null;
  cover_alt: string | null;
  published_at: string;
  updated_at: string;
  reading_time: number;
  featured: boolean;
  view_count: number;
  categories: { slug: string };
  profiles: AuthorRow;
};

export type PostRow = SummaryRow & {
  content_html: string;
  seo_title: string | null;
  seo_description: string | null;
  canonical_url: string | null;
  source_name: string | null;
  source_url: string | null;
  source_type: string;
  cover_credit: string | null;
  cover_credit_url: string | null;
  cover_license_url: string | null;
  tags: Tag[];
};

export const SUMMARY_COLUMNS =
  "id, slug, title, excerpt, cover_image, cover_alt, published_at, updated_at, reading_time, featured, view_count, categories!inner(slug), profiles!posts_author_id_fkey!inner(username, display_name, bio, avatar_url)";

export const POST_COLUMNS = `${SUMMARY_COLUMNS}, content_html, seo_title, seo_description, canonical_url, source_name, source_url, source_type, cover_credit, cover_credit_url, cover_license_url, tags(slug, name)`;

const toAuthor = (r: AuthorRow): Author => ({
  username: r.username,
  displayName: r.display_name,
  bio: r.bio,
  avatarUrl: r.avatar_url,
});

export function toSummary(r: SummaryRow): PostSummary {
  return {
    id: r.id,
    slug: r.slug,
    title: r.title,
    excerpt: r.excerpt,
    coverImage: r.cover_image,
    coverAlt: r.cover_alt,
    categorySlug: r.categories.slug,
    author: toAuthor(r.profiles),
    publishedAt: r.published_at,
    updatedAt: r.updated_at,
    readingTime: r.reading_time,
    featured: r.featured,
    viewCount: r.view_count,
  };
}

export function toPost(r: PostRow): Post {
  return {
    ...toSummary(r),
    contentHtml: r.content_html,
    tags: r.tags ?? [],
    seoTitle: r.seo_title,
    seoDescription: r.seo_description,
    canonicalUrl: r.canonical_url,
    sourceName: r.source_name,
    sourceUrl: r.source_url,
    sourceType: r.source_type,
    coverCredit: r.cover_credit ?? null,
    coverCreditUrl: r.cover_credit_url ?? null,
    coverLicenseUrl: r.cover_license_url ?? null,
  };
}

function fail(context: string, error: { message: string }): never {
  throw new Error(`Supabase ${context}: ${error.message}`);
}

/** Base query for published posts (RLS enforces this too; the filter keeps index use explicit). */
function publishedPosts(columns: string, count = false) {
  return getPublicClient()
    .from("posts")
    .select(columns, count ? { count: "exact" } : undefined)
    .in("status", ["published", "scheduled"])
    .lte("published_at", new Date().toISOString());
}

function toPage(
  rows: unknown,
  total: number | null,
  page: number,
  pageSize: number,
): Paginated<PostSummary> {
  const items = ((rows ?? []) as SummaryRow[]).map(toSummary);
  const t = total ?? items.length;
  return { items, total: t, page, pageSize, totalPages: Math.max(1, Math.ceil(t / pageSize)) };
}

const range = (page: number, pageSize: number) =>
  [(page - 1) * pageSize, page * pageSize - 1] as const;

export const supabaseRepository: ContentRepository = {
  async getFeaturedPost() {
    const { data, error } = await publishedPosts(SUMMARY_COLUMNS)
      .order("featured", { ascending: false })
      .order("published_at", { ascending: false })
      .limit(1);
    if (error) fail("getFeaturedPost", error);
    const row = (data as unknown as SummaryRow[])[0];
    return row ? toSummary(row) : null;
  },

  async getLatestPosts({ limit, excludeIds = [] }) {
    let query = publishedPosts(SUMMARY_COLUMNS)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (excludeIds.length > 0) query = query.not("id", "in", `(${excludeIds.join(",")})`);
    const { data, error } = await query;
    if (error) fail("getLatestPosts", error);
    return (data as unknown as SummaryRow[]).map(toSummary);
  },

  async getTrendingPosts(limit) {
    const { data, error } = await publishedPosts(SUMMARY_COLUMNS)
      .order("view_count", { ascending: false })
      .limit(limit);
    if (error) fail("getTrendingPosts", error);
    return (data as unknown as SummaryRow[]).map(toSummary);
  },

  async getPostsByCategory(slug, page, pageSize) {
    const [from, to] = range(page, pageSize);
    const { data, error, count } = await publishedPosts(SUMMARY_COLUMNS, true)
      .eq("categories.slug", slug)
      .order("published_at", { ascending: false })
      .range(from, to);
    if (error) fail("getPostsByCategory", error);
    return toPage(data, count, page, pageSize);
  },

  async getPostsByTag(slug, page, pageSize) {
    const db = getPublicClient();
    const { data: tag, error: tagError } = await db
      .from("tags")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (tagError) fail("getPostsByTag (tag)", tagError);
    if (!tag) return toPage([], 0, page, pageSize);

    const { data: links, error: linkError } = await db
      .from("post_tags")
      .select("post_id")
      .eq("tag_id", tag.id);
    if (linkError) fail("getPostsByTag (links)", linkError);
    const ids = (links ?? []).map((l: { post_id: string }) => l.post_id);
    if (ids.length === 0) return toPage([], 0, page, pageSize);

    const [from, to] = range(page, pageSize);
    const { data, error, count } = await publishedPosts(SUMMARY_COLUMNS, true)
      .in("id", ids)
      .order("published_at", { ascending: false })
      .range(from, to);
    if (error) fail("getPostsByTag", error);
    return toPage(data, count, page, pageSize);
  },

  async getPostsByAuthor(username, page, pageSize) {
    const [from, to] = range(page, pageSize);
    const { data, error, count } = await publishedPosts(SUMMARY_COLUMNS, true)
      .eq("profiles.username", username)
      .order("published_at", { ascending: false })
      .range(from, to);
    if (error) fail("getPostsByAuthor", error);
    return toPage(data, count, page, pageSize);
  },

  async getPostBySlug(slug) {
    const { data, error } = await publishedPosts(POST_COLUMNS).eq("slug", slug).maybeSingle();
    if (error) fail("getPostBySlug", error);
    return data ? toPost(data as unknown as PostRow) : null;
  },

  async getRelatedPosts(post, limit) {
    const { data, error } = await publishedPosts(SUMMARY_COLUMNS)
      .eq("categories.slug", post.categorySlug)
      .neq("id", post.id)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) fail("getRelatedPosts", error);
    return (data as unknown as SummaryRow[]).map(toSummary);
  },

  async getTag(slug) {
    const { data, error } = await getPublicClient()
      .from("tags")
      .select("slug, name")
      .eq("slug", slug)
      .maybeSingle();
    if (error) fail("getTag", error);
    return (data as Tag | null) ?? null;
  },

  async getAuthor(username) {
    const { data, error } = await getPublicClient()
      .from("profiles")
      .select("username, display_name, bio, avatar_url")
      .eq("username", username)
      .maybeSingle();
    if (error) fail("getAuthor", error);
    return data ? toAuthor(data as AuthorRow) : null;
  },

  async searchPosts(query, limit) {
    const { data, error } = await publishedPosts(SUMMARY_COLUMNS)
      .textSearch("search_vector", query, { type: "websearch", config: "english" })
      .limit(limit);
    if (error) fail("searchPosts", error);
    return (data as unknown as SummaryRow[]).map(toSummary);
  },

  async getStaticPostParams(limit) {
    const { data, error } = await publishedPosts("slug, categories!inner(slug)")
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) fail("getStaticPostParams", error);
    return (data as unknown as { slug: string; categories: { slug: string } }[]).map((r) => ({
      category: r.categories.slug,
      slug: r.slug,
    }));
  },

  async getPostsSince(sinceIso, limit) {
    const { data, error } = await publishedPosts(SUMMARY_COLUMNS)
      .gte("published_at", sinceIso)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) fail("getPostsSince", error);
    return (data as unknown as SummaryRow[]).map(toSummary);
  },

  async getSitemapPosts(limit) {
    // PostgREST returns at most 1,000 rows per request by default; split the sitemap past that.
    const { data, error } = await publishedPosts("slug, updated_at, categories!inner(slug)")
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) fail("getSitemapPosts", error);
    return (
      data as unknown as { slug: string; updated_at: string; categories: { slug: string } }[]
    ).map((r) => ({
      categorySlug: r.categories.slug,
      slug: r.slug,
      updatedAt: r.updated_at,
    }));
  },

  async getAllTags() {
    // post_tags RLS only exposes links to published posts, so !inner keeps used tags only.
    const { data, error } = await getPublicClient()
      .from("tags")
      .select("slug, name, post_tags!inner(post_id)")
      .order("name");
    if (error) fail("getAllTags", error);
    return (data as unknown as Tag[]).map(({ slug, name }) => ({ slug, name }));
  },

  async getRedirect(path) {
    const { data, error } = await getPublicClient()
      .from("redirects")
      .select("to_path")
      .eq("from_path", path)
      .maybeSingle();
    if (error) fail("getRedirect", error);
    return (data as { to_path: string } | null)?.to_path ?? null;
  },

  async getAllAuthors() {
    const { data, error } = await getPublicClient()
      .from("profiles")
      .select("username, display_name, bio, avatar_url, posts!posts_author_id_fkey!inner(id)")
      .order("display_name");
    if (error) fail("getAllAuthors", error);
    return (data as unknown as AuthorRow[]).map(toAuthor);
  },
};
