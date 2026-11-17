import Link from "next/link";
import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { Avatar } from "@/components/posts/avatar";
import { CategoryChip } from "@/components/posts/category-label";
import { Cover } from "@/components/posts/cover";
import { PostCard } from "@/components/posts/post-card";
import { getCategory } from "@/lib/categories";
import type { Post, PostSummary } from "@/lib/content";
import { splitAfterParagraph } from "@/lib/content/split";
import { addHeadingIds } from "@/lib/content/toc";
import { sanitizePostHtml } from "@/lib/admin/sanitize";
import { renderEmbeds } from "@/lib/embeds";
import { EmbedLoader } from "@/components/posts/embed-loader";
import { AdSlot } from "@/components/ads/ad-slot";
import { adSlot, showAdPlaceholders } from "@/lib/ads";
import { LazyComments } from "@/components/comments/lazy-comments";
import { ReadTracker } from "@/components/posts/read-tracker";
import { SaveButton } from "@/components/posts/save-button";
import { formatDate, formatReads } from "@/lib/format";
import { siteConfig } from "@/lib/site";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { SignupForm } from "@/components/newsletter/signup-form";

/** The article layout, shared by the public page and the newsroom preview. */
export function ArticleView({
  post,
  related,
  banner,
  interactive = true,
}: {
  post: Post;
  related: PostSummary[];
  banner?: ReactNode;
  /** Reads, saving and comments. Off for newsroom previews. */
  interactive?: boolean;
}) {
  const live = interactive && hasSupabaseEnv();
  const sidebarAd = interactive && Boolean(adSlot("sidebar") || showAdPlaceholders);
  const path = `/${post.categorySlug}/${post.slug}`;
  const category = getCategory(post.categorySlug);
  // Sanitised on save and again here, so HTML written straight to the database (bypassing the
  // editor) can never run scripts on the site.
  const withIds = addHeadingIds(sanitizePostHtml(post.contentHtml));
  const sourceUrl = post.sourceUrl && /^https?:\/\//i.test(post.sourceUrl) ? post.sourceUrl : null;
  const { html, providers } = renderEmbeds(withIds.html);
  const { headings } = withIds;
  // A mid-article ad after the third paragraph, on longer stories only.
  const halves = interactive && adSlot("inArticle") ? splitAfterParagraph(html) : null;
  const midPlaceholder = interactive && showAdPlaceholders ? splitAfterParagraph(html) : null;
  const split = halves ?? midPlaceholder;
  const updated = post.updatedAt !== post.publishedAt;

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      {banner}
      <Breadcrumbs
        className="text-muted"
        items={[
          { label: "Home", href: "/" },
          { label: category?.name ?? post.categorySlug, href: `/${post.categorySlug}` },
          { label: post.title },
        ]}
      />

      <header className="mt-7 max-w-4xl">
        <CategoryChip slug={post.categorySlug} />
        <h1 className="font-display mt-4 text-3xl leading-[1.08] font-bold tracking-tight text-balance sm:text-5xl">
          {post.title}
        </h1>
        <p className="text-muted mt-5 text-xl leading-relaxed">{post.excerpt}</p>
        <div className="border-border mt-7 flex flex-wrap items-center gap-3 border-y py-4">
          <Avatar author={post.author} size={44} />
          <div className="flex flex-col gap-0.5">
            <Link
              href={`/author/${post.author.username}`}
              className="font-semibold hover:underline"
            >
              {post.author.displayName}
            </Link>
            <p className="text-muted text-sm">
              Published <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time>
              {updated ? (
                <>
                  {" "}
                  · Updated <time dateTime={post.updatedAt}>{formatDate(post.updatedAt)}</time>
                </>
              ) : null}{" "}
              · {post.readingTime} min read
              {post.viewCount > 0 ? <> · {formatReads(post.viewCount)}</> : null}
            </p>
          </div>
          {live ? (
            <div className="ml-auto flex items-center gap-2">
              <a
                href="#comments"
                className="border-border hover:bg-surface-2 hidden h-11 items-center rounded-full border px-4 text-sm font-semibold sm:flex"
              >
                Comments
              </a>
              <SaveButton postId={post.id} path={path} />
            </div>
          ) : null}
        </div>
      </header>

      {post.coverImage ? (
        <figure className="mt-8">
          <Cover
            src={post.coverImage}
            alt={post.coverAlt}
            categorySlug={post.categorySlug}
            className="aspect-video rounded-[var(--radius-hero)]"
            sizes="(min-width: 1280px) 1232px, 100vw"
            priority
          />
          {post.coverCredit ? (
            <figcaption className="text-muted mt-2.5 text-xs">
              {post.coverCreditUrl ? (
                <a
                  href={post.coverCreditUrl}
                  target="_blank"
                  rel="nofollow noopener noreferrer"
                  className="hover:text-foreground hover:underline"
                >
                  {post.coverCredit}
                </a>
              ) : (
                post.coverCredit
              )}
              {post.coverLicenseUrl ? (
                <>
                  {" · "}
                  <a
                    href={post.coverLicenseUrl}
                    target="_blank"
                    rel="license nofollow noopener noreferrer"
                    className="hover:text-foreground underline"
                  >
                    Licence
                  </a>
                </>
              ) : null}
            </figcaption>
          ) : null}
        </figure>
      ) : null}

      <div className="mt-10 flex flex-wrap gap-16">
        <article className="max-w-[720px] min-w-0 flex-[999_1_560px]">
          {split ? (
            <>
              <div className="article-body" dangerouslySetInnerHTML={{ __html: split[0] }} />
              <AdSlot placement="inArticle" className="my-8" />
              <div className="article-body" dangerouslySetInnerHTML={{ __html: split[1] }} />
            </>
          ) : (
            <div className="article-body" dangerouslySetInnerHTML={{ __html: html }} />
          )}
          {providers.length > 0 ? <EmbedLoader providers={providers} /> : null}
          {interactive ? <AdSlot placement="article" className="mt-10" /> : null}

          {post.sourceType === "ai_assisted" ? (
            <p className="text-muted mt-10 text-sm">
              This story was drafted with AI assistance and reviewed and edited by the Limepost
              team.
            </p>
          ) : null}

          {sourceUrl ? (
            <p className="border-border bg-surface text-muted mt-10 rounded-[var(--radius-card)] border p-4 text-sm">
              Based on reporting by{" "}
              <a
                href={sourceUrl}
                target="_blank"
                rel="nofollow noopener noreferrer"
                className="text-foreground font-semibold underline underline-offset-2"
              >
                {post.sourceName ?? new URL(sourceUrl).hostname}
              </a>
              .
            </p>
          ) : null}

          {post.tags.length > 0 ? (
            <ul aria-label="Tags" className="mt-10 flex flex-wrap gap-2">
              {post.tags.map((tag) => (
                <li key={tag.slug}>
                  <Link
                    href={`/tag/${tag.slug}`}
                    className="bg-surface-2 flex h-9 items-center rounded-full px-3.5 text-sm hover:underline"
                  >
                    #{tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}

          <section
            aria-label="About the author"
            className="border-border bg-surface mt-10 flex gap-5 rounded-[var(--radius-card)] border p-6"
          >
            <Avatar author={post.author} size={64} />
            <div className="flex flex-col gap-1.5">
              <p className="text-muted text-xs font-semibold tracking-widest uppercase">
                Written by
              </p>
              <Link
                href={`/author/${post.author.username}`}
                className="font-display text-xl font-semibold hover:underline"
              >
                {post.author.displayName}
              </Link>
              {post.author.bio ? (
                <p className="text-muted leading-relaxed">{post.author.bio}</p>
              ) : null}
            </div>
          </section>

          {live ? (
            <section
              aria-labelledby="article-newsletter"
              className="border-border bg-surface mt-10 rounded-[var(--radius-card)] border p-6"
            >
              <h2 id="article-newsletter" className="font-display text-xl font-semibold">
                Get stories like this every Sunday
              </h2>
              <p className="text-muted mt-1 mb-4 text-sm">
                The week&apos;s most-read stories from {siteConfig.name}, in one email.
              </p>
              <SignupForm variant="card" />
            </section>
          ) : null}

          {live ? (
            <>
              <ReadTracker postId={post.id} />
              <LazyComments postId={post.id} path={path} />
            </>
          ) : null}
        </article>

        {headings.length > 1 || sidebarAd ? (
          <div className="min-w-0 flex-[1_1_260px]">
            <div className="sticky top-28 flex flex-col gap-8">
              {headings.length > 1 ? (
                <nav
                  aria-label="On this page"
                  className="border-border bg-surface rounded-[var(--radius-card)] border p-6"
                >
                  <p className="text-muted text-xs font-semibold tracking-widest uppercase">
                    On this page
                  </p>
                  <ol className="mt-3 flex list-decimal flex-col gap-2.5 pl-5">
                    {headings.map((h) => (
                      <li key={h.id}>
                        <a href={`#${h.id}`} className="hover:underline">
                          {h.text}
                        </a>
                      </li>
                    ))}
                  </ol>
                </nav>
              ) : null}
              {sidebarAd ? <AdSlot placement="sidebar" /> : null}
            </div>
          </div>
        ) : null}
      </div>

      {related.length > 0 ? (
        <section aria-labelledby="related-heading" className="mt-20">
          <h2 id="related-heading" className="font-display text-3xl font-bold tracking-tight">
            More like this
          </h2>
          <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-6">
            {related.map((p) => (
              <PostCard key={p.id} post={p} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
