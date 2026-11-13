import Link from "next/link";
import type { PostSummary } from "@/lib/content";
import { CategoryLabel } from "./category-label";
import { Cover } from "./cover";
import { PostMeta } from "./post-meta";

const href = (p: PostSummary) => `/${p.categorySlug}/${p.slug}`;

/** Vertical card for grids. */
export function PostCard({ post, headingLevel = 3 }: { post: PostSummary; headingLevel?: 2 | 3 }) {
  const Heading = `h${headingLevel}` as const;
  return (
    <article className="group relative flex flex-col gap-3">
      <Cover
        src={post.coverImage}
        alt={post.coverAlt}
        categorySlug={post.categorySlug}
        className="aspect-[16/10]"
        sizes="(min-width: 1280px) 300px, (min-width: 640px) 45vw, 100vw"
      />
      <CategoryLabel slug={post.categorySlug} />
      <Heading className="font-display text-xl leading-snug font-semibold text-balance group-hover:underline">
        {/* The stretched link makes the whole card clickable with one accessible link. */}
        <Link href={href(post)} className="after:absolute after:inset-0">
          {post.title}
        </Link>
      </Heading>
      <PostMeta post={post} showAuthor={false} />
    </article>
  );
}

/** Horizontal row for lists (category, tag, author, search). */
export function PostRow({ post }: { post: PostSummary }) {
  return (
    <article className="group border-border relative flex items-center gap-5 border-b py-6 sm:gap-6">
      <Cover
        src={post.coverImage}
        alt={post.coverAlt}
        categorySlug={post.categorySlug}
        className="aspect-[4/3] w-28 shrink-0 sm:w-48"
        sizes="(min-width: 640px) 192px, 112px"
      />
      <div className="flex min-w-0 flex-col gap-2">
        <CategoryLabel slug={post.categorySlug} />
        <h3 className="font-display text-lg leading-snug font-semibold text-balance group-hover:underline sm:text-[22px]">
          <Link href={href(post)} className="after:absolute after:inset-0">
            {post.title}
          </Link>
        </h3>
        <p className="text-muted hidden leading-relaxed sm:block">{post.excerpt}</p>
        <PostMeta post={post} />
      </div>
    </article>
  );
}

/** Large card with the excerpt, used for featured pairs. */
export function FeatureCard({ post }: { post: PostSummary }) {
  return (
    <article className="group relative flex flex-col gap-3">
      <Cover
        src={post.coverImage}
        alt={post.coverAlt}
        categorySlug={post.categorySlug}
        className="aspect-video rounded-[var(--radius-hero)]"
        sizes="(min-width: 1024px) 620px, 100vw"
      />
      <CategoryLabel slug={post.categorySlug} />
      <h2 className="font-display text-2xl leading-tight font-bold tracking-tight text-balance group-hover:underline sm:text-3xl">
        <Link href={href(post)} className="after:absolute after:inset-0">
          {post.title}
        </Link>
      </h2>
      <p className="text-muted leading-relaxed">{post.excerpt}</p>
      <PostMeta post={post} />
    </article>
  );
}
