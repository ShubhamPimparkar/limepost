import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryView } from "@/components/views/category-view";
import { getCategory } from "@/lib/categories";
import { content, PAGE_SIZE, parsePageParam } from "@/lib/content";

export const revalidate = 300;

/** Built on first visit, then cached and refreshed like the rest of the site (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ category: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { category: slug, page } = await params;
  const category = getCategory(slug);
  const n = parsePageParam(page);
  if (!category || !n) return {};
  return {
    title: `${category.name} — page ${n}`,
    description: category.description,
    alternates: { canonical: `/${category.slug}/page/${n}` },
  };
}

export default async function CategoryPagedPage({ params }: Props) {
  const { category: slug, page: pageParam } = await params;
  const category = getCategory(slug);
  const n = parsePageParam(pageParam);
  if (!category || !n) notFound();

  const page = await content.getPostsByCategory(category.slug, n, PAGE_SIZE);
  if (n > page.totalPages) notFound();

  return <CategoryView category={category} page={page} popular={[]} />;
}
