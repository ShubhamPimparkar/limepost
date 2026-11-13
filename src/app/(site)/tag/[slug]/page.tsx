import type { Metadata } from "next";
import { TagArchive } from "@/components/views/archives";
import { content } from "@/lib/content";

export const revalidate = 300;

/** Built on first visit, then cached and refreshed like the rest of the site (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const tag = await content.getTag((await params).slug);
  if (!tag) return {};
  const { total } = await content.getPostsByTag(tag.slug, 1, 1);
  return {
    // Thin tag pages add little for searchers: crawl the links, don't index the page.
    robots: total < 2 ? { index: false, follow: true } : undefined,
    title: `#${tag.name} stories`,
    description: `All Limepost stories tagged ${tag.name}.`,
    alternates: { canonical: `/tag/${tag.slug}` },
  };
}

export default async function TagPage({ params }: Props) {
  return <TagArchive slug={(await params).slug} page={1} />;
}
