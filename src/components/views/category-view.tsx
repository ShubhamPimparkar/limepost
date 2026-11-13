import { Breadcrumbs } from "@/components/breadcrumbs";
import { AdSlot } from "@/components/ads/ad-slot";
import { Pagination } from "@/components/pagination";
import { FeatureCard, PostRow } from "@/components/posts/post-card";
import { TrendingList } from "@/components/posts/trending-list";
import type { Category } from "@/lib/categories";
import { topicColor } from "@/lib/categories";
import type { Paginated, PostSummary } from "@/lib/content";

type Props = { category: Category; page: Paginated<PostSummary>; popular: PostSummary[] };

export function CategoryView({ category, page, popular }: Props) {
  const isFirst = page.page === 1;
  const featured = isFirst ? page.items.slice(0, 2) : [];
  const rest = isFirst ? page.items.slice(2) : page.items;

  return (
    <>
      <section className="text-background" style={{ backgroundColor: topicColor(category.slug) }}>
        {/* Compact strip: stories should start above the fold. */}
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-6 sm:py-6">
          <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: category.name }]} />
          <div className="mt-1.5 flex flex-wrap items-baseline gap-x-5 gap-y-1">
            <h1 className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
              {category.name}
            </h1>
            <p className="text-base leading-snug opacity-90">{category.description}</p>
            {isFirst ? null : <p className="text-sm font-semibold">· Page {page.page}</p>}
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-4 pt-10 sm:px-6">
        {page.items.length === 0 ? (
          <p className="text-muted py-16 text-lg">
            No stories in {category.name} yet. Check back soon.
          </p>
        ) : null}

        {featured.length > 0 ? (
          <div className="grid gap-8 md:grid-cols-2">
            {featured.map((post) => (
              <FeatureCard key={post.id} post={post} />
            ))}
          </div>
        ) : null}

        <div className="mt-12 flex flex-wrap gap-14">
          <section aria-labelledby="all-heading" className="min-w-0 flex-[999_1_560px]">
            {rest.length > 0 ? (
              <>
                <h2
                  id="all-heading"
                  className="border-border font-display border-b pb-4 text-2xl font-semibold"
                >
                  {isFirst ? `More in ${category.name}` : `${category.name} stories`}
                </h2>
                {rest.map((post, i) => (
                  <div key={post.id}>
                    <PostRow post={post} />
                    {i === 3 && rest.length > 6 ? (
                      <AdSlot placement="listing" className="border-border border-b py-6" />
                    ) : null}
                  </div>
                ))}
              </>
            ) : null}
            <Pagination
              page={page.page}
              totalPages={page.totalPages}
              basePath={`/${category.slug}`}
            />
          </section>
          {popular.length > 0 ? (
            <aside aria-label="Popular" className="min-w-0 flex-[1_1_300px]">
              <TrendingList posts={popular} />
              <AdSlot placement="sidebar" className="sticky top-28 mt-8" />
            </aside>
          ) : null}
        </div>
      </div>
    </>
  );
}
