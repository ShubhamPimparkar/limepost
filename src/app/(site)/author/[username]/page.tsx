import type { Metadata } from "next";
import { AuthorArchive } from "@/components/views/archives";
import { content } from "@/lib/content";
import { openGraphBase } from "@/lib/seo/metadata";

export const revalidate = 300;

/** Built on first visit, then cached and refreshed like the rest of the site (ISR). */
export function generateStaticParams() {
  return [];
}

type Props = { params: Promise<{ username: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const author = await content.getAuthor((await params).username);
  if (!author) return {};
  return {
    title: `${author.displayName}, writer`,
    description: author.bio ?? `Stories by ${author.displayName} on Limepost.`,
    alternates: { canonical: `/author/${author.username}` },
    openGraph: { ...openGraphBase, type: "profile", url: `/author/${author.username}` },
  };
}

export default async function AuthorPage({ params }: Props) {
  return <AuthorArchive username={(await params).username} page={1} />;
}
