import sample from "@/content/sample-content.json";
import { paginate } from "./paginate";
import type { Author, ContentRepository, Post, PostSummary, Tag } from "./types";

/**
 * Local backend: reads src/content/sample-content.json.
 * Used automatically when Supabase env vars are not set, so the site runs with no services.
 */
type SamplePost = (typeof sample.posts)[number];

const authors = new Map<string, Author>(sample.authors.map((a) => [a.username, a as Author]));
const tags = new Map<string, Tag>(sample.tags.map((t) => [t.slug, t]));

function toPost(p: SamplePost): Post {
  const author = authors.get(p.authorUsername);
  if (!author) throw new Error(`Sample post "${p.slug}" has unknown author "${p.authorUsername}"`);
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    contentHtml: p.contentHtml,
    coverImage: p.coverImage,
    coverAlt: p.coverAlt,
    categorySlug: p.categorySlug,
    author,
    tags: p.tags.map((slug) => tags.get(slug) ?? { slug, name: slug }),
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    readingTime: p.readingTime,
    featured: p.featured,
    viewCount: p.viewCount,
    seoTitle: p.seoTitle,
    seoDescription: p.seoDescription,
    canonicalUrl: p.canonicalUrl,
    sourceName: null,
    sourceUrl: null,
    sourceType: "original",
    coverCredit: null,
    coverCreditUrl: null,
    coverLicenseUrl: null,
  };
}

/** Cards and lists get a summary, so they never ship full article HTML. */
function toSummary(p: Post): PostSummary {
  return {
    id: p.id,
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    coverImage: p.coverImage,
    coverAlt: p.coverAlt,
    categorySlug: p.categorySlug,
    author: p.author,
    publishedAt: p.publishedAt,
    updatedAt: p.updatedAt,
    readingTime: p.readingTime,
    featured: p.featured,
    viewCount: p.viewCount,
  };
}

/** All published posts, newest first. Sample posts may be dated in the future relative to `now`. */
function published(now = Date.now()): Post[] {
  return sample.posts
    .map(toPost)
    .filter((p) => Date.parse(p.publishedAt) <= now)
    .sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

const stripHtml = (html: string) => html.replace(/<[^>]+>/g, " ");

export const localRepository: ContentRepository = {
  async getFeaturedPost() {
    const posts = published();
    const post = posts.find((p) => p.featured) ?? posts[0];
    return post ? toSummary(post) : null;
  },

  async getLatestPosts({ limit, excludeIds = [] }) {
    return published()
      .filter((p) => !excludeIds.includes(p.id))
      .slice(0, limit)
      .map(toSummary);
  },

  async getTrendingPosts(limit) {
    return [...published()]
      .sort((a, b) => b.viewCount - a.viewCount)
      .slice(0, limit)
      .map(toSummary);
  },

  async getPostsByCategory(slug, page, pageSize) {
    return paginate(
      published()
        .filter((p) => p.categorySlug === slug)
        .map(toSummary),
      page,
      pageSize,
    );
  },

  async getPostsByTag(slug, page, pageSize) {
    const list = published().filter((p) => p.tags.some((t) => t.slug === slug));
    return paginate(list.map(toSummary), page, pageSize);
  },

  async getPostsByAuthor(username, page, pageSize) {
    const list = published().filter((p) => p.author.username === username);
    return paginate(list.map(toSummary), page, pageSize);
  },

  async getPostBySlug(slug) {
    return published().find((p) => p.slug === slug) ?? null;
  },

  async getRelatedPosts(post, limit) {
    const others = published().filter((p) => p.id !== post.id);
    const tagSlugs = new Set(post.tags.map((t) => t.slug));
    const score = (p: Post) =>
      (p.categorySlug === post.categorySlug ? 2 : 0) +
      p.tags.filter((t) => tagSlugs.has(t.slug)).length;
    return others
      .map((p) => ({ p, s: score(p) }))
      .filter(({ s }) => s > 0)
      .sort((a, b) => b.s - a.s || Date.parse(b.p.publishedAt) - Date.parse(a.p.publishedAt))
      .slice(0, limit)
      .map(({ p }) => toSummary(p));
  },

  async getTag(slug) {
    return tags.get(slug) ?? null;
  },

  async getAuthor(username) {
    return authors.get(username) ?? null;
  },

  async searchPosts(query, limit) {
    const terms = query
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length > 1);
    if (terms.length === 0) return [];
    return published()
      .map((p) => {
        const title = p.title.toLowerCase();
        const body = `${p.excerpt} ${stripHtml(p.contentHtml)}`.toLowerCase();
        const score = terms.reduce(
          (sum, t) => sum + (title.includes(t) ? 3 : 0) + (body.includes(t) ? 1 : 0),
          0,
        );
        return { p, score };
      })
      .filter(({ score }) => score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map(({ p }) => toSummary(p));
  },

  async getStaticPostParams(limit) {
    return published()
      .slice(0, limit)
      .map((p) => ({ category: p.categorySlug, slug: p.slug }));
  },

  async getPostsSince(sinceIso, limit) {
    const since = Date.parse(sinceIso);
    return published()
      .filter((p) => Date.parse(p.publishedAt) >= since)
      .slice(0, limit)
      .map(toSummary);
  },

  async getSitemapPosts(limit) {
    return published()
      .slice(0, limit)
      .map((p) => ({ categorySlug: p.categorySlug, slug: p.slug, updatedAt: p.updatedAt }));
  },

  async getAllTags() {
    const used = new Set(published().flatMap((p) => p.tags.map((t) => t.slug)));
    return [...tags.values()].filter((t) => used.has(t.slug));
  },

  async getRedirect() {
    return null;
  },

  async getAllAuthors() {
    const used = new Set(published().map((p) => p.author.username));
    return [...authors.values()].filter((a) => used.has(a.username));
  },
};
