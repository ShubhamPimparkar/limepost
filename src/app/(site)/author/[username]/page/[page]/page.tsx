import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AuthorArchive } from "@/components/views/archives";
import { parsePageParam } from "@/lib/content";

export const revalidate = 300;

/** Built on first visit, then cached and refreshed like the rest of the site (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ username: string; page: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { username, page } = await params;
  const n = parsePageParam(page);
  return n ? { alternates: { canonical: `/author/${username}/page/${n}` } } : {};
}

export default async function AuthorPagedPage({ params }: Props) {
  const { username, page } = await params;
  const n = parsePageParam(page);
  if (!n) notFound();
  return <AuthorArchive username={username} page={n} />;
}
