import { ImageResponse } from "next/og";
import { getCategory, topicHex } from "@/lib/categories";
import { siteConfig } from "@/lib/site";
import { OgCard, ogSize } from "@/lib/seo/og-card";

export const alt = `${siteConfig.name} topic`;
export const size = ogSize;
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ category: string }> }) {
  const slug = (await params).category;
  const category = getCategory(slug);
  return new ImageResponse(
    <OgCard
      eyebrow={category?.name ?? siteConfig.name}
      title={category?.description ?? siteConfig.tagline}
      color={topicHex[slug] ?? "#c8f135"}
    />,
    size,
  );
}
