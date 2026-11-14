export type Author = {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
};

export type Tag = {
  slug: string;
  name: string;
};

/** What lists and cards need. */
export type PostSummary = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  coverImage: string | null;
  coverAlt: string | null;
  categorySlug: string;
  author: Author;
  publishedAt: string;
  updatedAt: string;
  readingTime: number;
  featured: boolean;
  viewCount: number;
};

/** A full article. */
export type Post = PostSummary & {
  contentHtml: string;
  tags: Tag[];
  seoTitle: string | null;
  seoDescription: string | null;
  canonicalUrl: string | null;
  /** Set for stories based on another outlet's report. */
  sourceName: string | null;
  sourceUrl: string | null;
  /** "original" | "aggregated" | "ai_assisted" */
  sourceType: string;
  /** Credit line for the cover image, e.g. “Photo: … by …, CC BY 2.0”. */
  coverCredit: string | null;
  coverCreditUrl: string | null;
  coverLicenseUrl: string | null;
};

export type Paginated<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export interface ContentRepository {
  getFeaturedPost(): Promise<PostSummary | null>;
  getLatestPosts(options: { limit: number; excludeIds?: string[] }): Promise<PostSummary[]>;
  getTrendingPosts(limit: number): Promise<PostSummary[]>;
  getPostsByCategory(slug: string, page: number, pageSize: number): Promise<Paginated<PostSummary>>;
  getPostsByTag(slug: string, page: number, pageSize: number): Promise<Paginated<PostSummary>>;
  getPostsByAuthor(
    username: string,
    page: number,
    pageSize: number,
  ): Promise<Paginated<PostSummary>>;
  getPostBySlug(slug: string): Promise<Post | null>;
  getRelatedPosts(post: Post, limit: number): Promise<PostSummary[]>;
  getTag(slug: string): Promise<Tag | null>;
  getAuthor(username: string): Promise<Author | null>;
  searchPosts(query: string, limit: number): Promise<PostSummary[]>;
  /** Recent posts to pre-render at build time; others render on first visit. */
  getStaticPostParams(limit: number): Promise<{ category: string; slug: string }[]>;
  /** Posts published at or after `sinceIso`, newest first (Google News sitemap). */
  getPostsSince(sinceIso: string, limit: number): Promise<PostSummary[]>;
  /** Minimal rows for sitemap.xml. */
  getSitemapPosts(limit: number): Promise<SitemapPost[]>;
  /** Tags and authors that have at least one published post. */
  getAllTags(): Promise<Tag[]>;
  getAllAuthors(): Promise<Author[]>;
  /** Where an old post URL now lives (after a slug or topic change), if anywhere. */
  getRedirect(path: string): Promise<string | null>;
}

export type SitemapPost = { categorySlug: string; slug: string; updatedAt: string };
