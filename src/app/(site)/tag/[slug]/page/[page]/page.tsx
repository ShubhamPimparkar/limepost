import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TagArchive } from "@/components/views/archives";
import { parsePageParam } from "@/lib/content";

export const revalidate = 300;

/** Built on first visit, then cached and refreshed like the rest of the site (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ slug: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug, page } = await params;
  const n = parsePageParam(page);
  return n ? { alternates: { canonical: `/tag/${slug}/page/${n}` } } : {};
}

export default async function TagPagedPage({ params }: Props) {
  const { slug, page } = await params;
  const n = parsePageParam(page);
  if (!n) notFound();
  return <TagArchive slug={slug} page={n} />;
}
