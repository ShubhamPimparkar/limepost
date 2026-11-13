import { describe, expect, it } from "vitest";
import { cleanUrl, isAllowedFeedUrl, parseFeedXml, titleKey, toPlainText } from "./parse";

const RSS = `<?xml version="1.0"?>
<rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>Example &amp; Co</title><link>https://example.com/</link>
    <item>
      <title><![CDATA[Markets rise &amp; fall]]></title>
      <link>https://example.com/a?utm_source=rss&amp;id=7#top</link>
      <description><![CDATA[<p>Stocks <b>moved</b> today.</p><img src="https://example.com/inline.jpg">]]></description>
      <pubDate>Wed, 11 Nov 2026 10:00:00 GMT</pubDate>
      <media:thumbnail url="https://example.com/thumb.jpg"/>
    </item>
    <item>
      <title>Second story</title>
      <guid isPermaLink="true">https://example.com/b</guid>
      <description>Plain text</description>
      <dc:date>2026-11-10T08:00:00Z</dc:date>
      <enclosure url="https://example.com/enc.png" type="image/png"/>
    </item>
    <item><title>No link at all</title></item>
  </channel>
</rss>`;

const ATOM = `<?xml version="1.0"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Atom site</title>
  <link rel="self" href="https://atom.test/feed"/><link href="https://atom.test/"/>
  <entry>
    <title>Atom entry</title>
    <link rel="alternate" href="/posts/1"/>
    <updated>2026-11-09T07:30:00Z</updated>
    <summary type="html">&lt;p&gt;Summary &amp;amp; more&lt;/p&gt;</summary>
  </entry>
</feed>`;

describe("parseFeedXml", () => {
  it("reads RSS 2.0 items, cleaning URLs and picking images", () => {
    const feed = parseFeedXml(RSS, "https://example.com/feed");
    expect(feed.title).toBe("Example & Co");
    expect(feed.entries).toHaveLength(2);
    const [a, b] = feed.entries;
    expect(a).toEqual({
      url: "https://example.com/a?id=7",
      title: "Markets rise & fall",
      summary: "Stocks moved today.",
      imageUrl: "https://example.com/thumb.jpg",
      publishedAt: "2026-11-11T10:00:00.000Z",
    });
    expect(b?.url).toBe("https://example.com/b");
    expect(b?.imageUrl).toBe("https://example.com/enc.png");
    expect(b?.publishedAt).toBe("2026-11-10T08:00:00.000Z");
  });

  it("reads Atom entries and resolves relative links", () => {
    const feed = parseFeedXml(ATOM, "https://atom.test/feed");
    expect(feed.siteUrl).toBe("https://atom.test/");
    expect(feed.entries[0]).toMatchObject({
      url: "https://atom.test/posts/1",
      title: "Atom entry",
      summary: "Summary & more",
      publishedAt: "2026-11-09T07:30:00.000Z",
    });
  });

  it("rejects things that aren't feeds", () => {
    expect(() => parseFeedXml("<html><body>hi</body></html>")).toThrow();
  });
});

describe("helpers", () => {
  it("normalises titles for duplicate detection", () => {
    expect(titleKey("India wins!  The final — 2026")).toBe(titleKey("india WINS: the final 2026"));
  });

  it("strips tracking params", () => {
    expect(cleanUrl("https://x.com/p?utm_medium=a&fbclid=b&q=1")).toBe("https://x.com/p?q=1");
    expect(cleanUrl("javascript:alert(1)")).toBeNull();
  });

  it("truncates plain text at a word boundary", () => {
    expect(toPlainText("<p>one two three four five</p>", 12)).toBe("one two…");
  });

  it("blocks local and private feed URLs", () => {
    expect(isAllowedFeedUrl("https://feeds.bbci.co.uk/news/rss.xml")).toBe(true);
    expect(isAllowedFeedUrl("http://localhost:3000/rss.xml")).toBe(false);
    expect(isAllowedFeedUrl("http://192.168.1.4/feed")).toBe(false);
    expect(isAllowedFeedUrl("file:///etc/passwd")).toBe(false);
  });
});
