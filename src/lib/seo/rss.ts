export type FeedItem = {
  title: string;
  link: string;
  description: string;
  publishedAt: string;
  category?: string;
  author?: string;
};

type Feed = {
  title: string;
  description: string;
  siteUrl: string;
  feedUrl: string;
  items: FeedItem[];
};

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** RSS 2.0 feed. lastBuildDate is the newest item's date, so output is stable between builds. */
export function buildRssFeed({ title, description, siteUrl, feedUrl, items }: Feed): string {
  const newest = items[0]?.publishedAt;
  const entries = items
    .map(
      (item) => `    <item>
      <title>${escapeXml(item.title)}</title>
      <link>${escapeXml(item.link)}</link>
      <guid isPermaLink="true">${escapeXml(item.link)}</guid>
      <description>${escapeXml(item.description)}</description>
      <pubDate>${new Date(item.publishedAt).toUTCString()}</pubDate>${
        item.category ? `\n      <category>${escapeXml(item.category)}</category>` : ""
      }${item.author ? `\n      <dc:creator>${escapeXml(item.author)}</dc:creator>` : ""}
    </item>`,
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${escapeXml(title)}</title>
    <link>${escapeXml(siteUrl)}</link>
    <description>${escapeXml(description)}</description>
    <language>en-IN</language>
    <atom:link href="${escapeXml(feedUrl)}" rel="self" type="application/rss+xml" />${
      newest ? `\n    <lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>` : ""
    }
${entries}
  </channel>
</rss>
`;
}

export const rssHeaders = {
  "Content-Type": "application/rss+xml; charset=utf-8",
  "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=86400",
};
