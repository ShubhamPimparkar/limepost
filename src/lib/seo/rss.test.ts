import { describe, expect, it } from "vitest";
import { buildRssFeed, escapeXml } from "./rss";

describe("escapeXml", () => {
  it("escapes the five XML entities", () => {
    expect(escapeXml(`a & b < c > d "e" 'f'`)).toBe(
      "a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;",
    );
  });
});

describe("buildRssFeed", () => {
  const feed = buildRssFeed({
    title: "Limepost",
    description: "All stories",
    siteUrl: "https://limepost.test",
    feedUrl: "https://limepost.test/rss.xml",
    items: [
      {
        title: "Tom & Jerry <review>",
        link: "https://limepost.test/movies-tv/tom",
        description: "A classic",
        publishedAt: "2026-11-10T10:00:00Z",
        category: "Movies & TV",
        author: "Rohan",
      },
    ],
  });

  it("is an RSS 2.0 document with a self link", () => {
    expect(feed).toContain('<rss version="2.0"');
    expect(feed).toContain('href="https://limepost.test/rss.xml" rel="self"');
  });

  it("escapes item text and formats dates", () => {
    expect(feed).toContain("<title>Tom &amp; Jerry &lt;review&gt;</title>");
    expect(feed).toContain("<pubDate>Tue, 10 Nov 2026 10:00:00 GMT</pubDate>");
    expect(feed).toContain("<lastBuildDate>Tue, 10 Nov 2026 10:00:00 GMT</lastBuildDate>");
    expect(feed).toContain("<category>Movies &amp; TV</category>");
  });
});
