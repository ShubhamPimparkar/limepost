import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryView } from "@/components/views/category-view";
import { categories, getCategory } from "@/lib/categories";
import { content, PAGE_SIZE } from "@/lib/content";
import { openGraphBase } from "@/lib/seo/metadata";

export const revalidate = 300;

type Props = { params: Promise<{ category: string }> };

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const category = getCategory((await params).category);
  if (!category) return {};
  return {
    title: `${category.name} news, guides and stories`,
    description: category.description,
    alternates: {
      canonical: `/${category.slug}`,
      types: {
        "application/rss+xml": [
          { url: `/${category.slug}/rss.xml`, title: `${category.name} — Limepost` },
        ],
      },
    },
    openGraph: {
      ...openGraphBase,
      type: "website",
      url: `/${category.slug}`,
      title: category.name,
      description: category.description,
    },
  };
}

export default async function CategoryPage({ params }: Props) {
  const category = getCategory((await params).category);
  if (!category) notFound();

  const [page, popular] = await Promise.all([
    content.getPostsByCategory(category.slug, 1, PAGE_SIZE),
    content.getTrendingPosts(4),
  ]);

  return <CategoryView category={category} page={page} popular={popular} />;
}
