import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { cache } from "react";
import { JsonLd } from "@/components/json-ld";
import { ArticleView } from "@/components/views/article-view";
import { getCategory } from "@/lib/categories";
import { content } from "@/lib/content";
import { articleJsonLd } from "@/lib/seo/jsonld";
import { openGraphBase } from "@/lib/seo/metadata";

export const revalidate = 300;

type Props = { params: Promise<{ category: string; slug: string }> };

/** Deduplicates the lookup between generateMetadata and the page in one request. */
const getPost = cache((slug: string) => content.getPostBySlug(slug));

export function generateStaticParams() {
  return content.getStaticPostParams(100);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = await getPost((await params).slug);
  if (!post) return {};
  const url = `/${post.categorySlug}/${post.slug}`;
  const description = post.seoDescription ?? post.excerpt;
  return {
    title: post.seoTitle ?? post.title,
    description,
    alternates: { canonical: post.canonicalUrl ?? url },
    authors: [{ name: post.author.displayName, url: `/author/${post.author.username}` }],
    openGraph: {
      ...openGraphBase,
      type: "article",
      url,
      title: post.title,
      description,
      publishedTime: post.publishedAt,
      modifiedTime: post.updatedAt,
      section: getCategory(post.categorySlug)?.name,
      tags: post.tags.map((t) => t.name),
    },
  };
}

export default async function ArticlePage({ params }: Props) {
  const { category: categoryParam, slug } = await params;
  const post = await getPost(slug);
  if (!post) {
    const movedTo = await content.getRedirect(`/${categoryParam}/${slug}`);
    if (movedTo) permanentRedirect(movedTo);
    notFound();
  }
  // A post moved to another topic keeps working: send readers (and crawlers) to the right URL.
  if (post.categorySlug !== categoryParam) permanentRedirect(`/${post.categorySlug}/${post.slug}`);

  const related = await content.getRelatedPosts(post, 4);

  return (
    <>
      <JsonLd data={articleJsonLd(post)} />
      <ArticleView post={post} related={related} />
    </>
  );
}
