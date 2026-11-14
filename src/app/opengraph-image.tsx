import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";
import { OgCard, ogSize } from "@/lib/seo/og-card";

export const alt = `${siteConfig.name} — ${siteConfig.tagline}`;
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return new ImageResponse(
    <OgCard
      eyebrow="News · Tech · Sports · Movies & more"
      title={`${siteConfig.tagline}.`}
      color="#ffe14d"
    />,
    size,
  );
}
