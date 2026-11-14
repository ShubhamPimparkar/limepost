import Image from "next/image";
import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { SignupForm } from "@/components/newsletter/signup-form";
import { CategoryChip } from "@/components/posts/category-label";
import { PostCard } from "@/components/posts/post-card";
import { PostMeta } from "@/components/posts/post-meta";
import { TrendingList } from "@/components/posts/trending-list";
import { categories, getCategory, topicColor } from "@/lib/categories";
import { content } from "@/lib/content";
import { mustHotlink, skipImageOptimizer } from "@/lib/images";

export const revalidate = 300;

export default async function HomePage() {
  const [featured, trending] = await Promise.all([
    content.getFeaturedPost(),
    content.getTrendingPosts(4),
  ]);
  const latest = await content.getLatestPosts({
    limit: 8,
    excludeIds: featured ? [featured.id] : [],
  });

  return (
    <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6">
      <h1 className="sr-only">Limepost — latest stories</h1>

      <div className="flex flex-wrap gap-6">
        {featured ? (
          <article
            className={`group relative isolate flex min-h-[460px] min-w-0 flex-[2_1_620px] flex-col justify-end overflow-hidden rounded-[var(--radius-hero)] p-8 sm:p-10 ${
              featured.coverImage ? "text-white" : "text-background"
            }`}
            style={{ backgroundColor: topicColor(featured.categorySlug) }}
          >
            {featured.coverImage ? (
              <>
                <Image
                  src={featured.coverImage}
                  alt={featured.coverAlt ?? ""}
                  fill
                  priority
                  unoptimized={skipImageOptimizer || mustHotlink(featured.coverImage)}
                  sizes="(min-width: 1280px) 820px, (min-width: 1024px) 65vw, 100vw"
                  className="-z-10 object-cover transition-transform duration-500 group-hover:scale-[1.02]"
                  style={{ objectPosition: "50% 30%" }}
                />
                <div
                  aria-hidden
                  className="absolute inset-0 -z-10 bg-linear-to-t from-black/85 via-black/45 to-black/5"
                />
              </>
            ) : null}
            <span className="bg-background text-foreground mb-5 w-fit rounded-full px-3 py-1.5 text-sm font-semibold">
              {getCategory(featured.categorySlug)?.name}
            </span>
            <h2 className="font-display max-w-3xl text-4xl leading-[1.02] font-bold tracking-tight text-balance sm:text-6xl">
              <Link
                href={`/${featured.categorySlug}/${featured.slug}`}
                className="group-hover:underline after:absolute after:inset-0"
              >
                {featured.title}
              </Link>
            </h2>
            <p className="mt-5 max-w-2xl text-lg leading-relaxed">{featured.excerpt}</p>
            <PostMeta
              post={featured}
              className={`mt-6 font-medium ${featured.coverImage ? "text-white/85" : "text-background"}`}
            />
          </article>
        ) : null}
        <div className="min-w-0 flex-[1_1_320px]">
          <TrendingList posts={trending} />
        </div>
      </div>

      <section aria-labelledby="latest-heading" className="mt-16">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <h2 id="latest-heading" className="font-display text-4xl font-bold tracking-tight">
            Latest stories
          </h2>
        </div>
        <div className="mt-8 grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-6 gap-y-10">
          {latest.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
        </div>
      </section>

      <AdSlot placement="home" className="mt-16" />

      <section aria-labelledby="topics-heading" className="mt-16">
        <h2 id="topics-heading" className="font-display text-2xl font-semibold">
          Explore topics
        </h2>
        <div className="mt-5 flex flex-wrap gap-3">
          {categories.map((c) => (
            <CategoryChip key={c.slug} slug={c.slug} />
          ))}
        </div>
      </section>

      <section
        id="newsletter"
        aria-labelledby="newsletter-heading"
        className="bg-accent text-accent-foreground mt-16 grid scroll-mt-28 gap-8 rounded-3xl p-8 sm:p-12 lg:grid-cols-[1fr_1.1fr] lg:items-center"
      >
        <div>
          <h2 id="newsletter-heading" className="font-display text-4xl font-bold tracking-tight">
            The week, in one email.
          </h2>
          <p className="mt-3 max-w-xl text-lg">
            The most-read stories every Sunday, or a short briefing every morning. Free, and you can
            unsubscribe in one tap.
          </p>
        </div>
        <SignupForm variant="hero" />
      </section>
    </div>
  );
}
