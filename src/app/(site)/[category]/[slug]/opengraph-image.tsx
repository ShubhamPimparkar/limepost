import { ImageResponse } from "next/og";
import { getCategory, topicHex } from "@/lib/categories";
import { content } from "@/lib/content";
import { formatDate } from "@/lib/format";
import { siteConfig } from "@/lib/site";
import { OgCard, ogSize } from "@/lib/seo/og-card";

export const alt = `${siteConfig.name} article`;
export const size = ogSize;
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ category: string; slug: string }>;
}) {
  const { slug } = await params;
  const post = await content.getPostBySlug(slug);

  if (!post) {
    return new ImageResponse(
      <OgCard eyebrow={siteConfig.name} title={siteConfig.tagline} color="#c8f135" />,
      size,
    );
  }

  return new ImageResponse(
    <OgCard
      eyebrow={getCategory(post.categorySlug)?.name ?? post.categorySlug}
      title={post.title}
      color={topicHex[post.categorySlug] ?? "#c8f135"}
      footer={`${post.author.displayName} · ${formatDate(post.publishedAt)} · ${post.readingTime} min read`}
    />,
    size,
  );
}
