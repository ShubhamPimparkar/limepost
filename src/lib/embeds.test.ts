import { describe, expect, it } from "vitest";
import { embedPlaceholder, parseEmbedUrl, renderEmbeds } from "./embeds";

describe("parseEmbedUrl", () => {
  it("understands YouTube links", () => {
    for (const link of [
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ",
      "https://m.youtube.com/watch?v=dQw4w9WgXcQ&feature=share",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube.com/embed/dQw4w9WgXcQ",
    ]) {
      expect(parseEmbedUrl(link)?.id).toBe("dQw4w9WgXcQ");
    }
    expect(parseEmbedUrl("https://youtu.be/dQw4w9WgXcQ?t=1m30s")?.start).toBe(90);
  });

  it("understands X and Twitter links", () => {
    expect(parseEmbedUrl("https://x.com/NASA/status/1234567890123456789?s=20")).toEqual({
      provider: "x",
      id: "1234567890123456789",
      url: "https://twitter.com/NASA/status/1234567890123456789",
    });
    expect(parseEmbedUrl("https://twitter.com/i/web/status/1234567890")?.id).toBe("1234567890");
  });

  it("understands Instagram posts and reels", () => {
    expect(parseEmbedUrl("https://www.instagram.com/p/C1a2B3c4D5e/?igsh=abc")?.url).toBe(
      "https://www.instagram.com/p/C1a2B3c4D5e/",
    );
    expect(parseEmbedUrl("https://instagram.com/reels/C1a2B3c4D5e")?.url).toBe(
      "https://www.instagram.com/reel/C1a2B3c4D5e/",
    );
  });

  it("rejects look-alike hosts, bad IDs and other schemes", () => {
    expect(parseEmbedUrl("https://youtube.com.evil.test/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(parseEmbedUrl("https://www.youtube.com/watch?v=bad")).toBeNull();
    expect(parseEmbedUrl("https://x.com/user/status/notanumber")).toBeNull();
    expect(parseEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(parseEmbedUrl("https://example.com/video")).toBeNull();
  });
});

describe("renderEmbeds", () => {
  it("turns placeholders into players and reports providers", () => {
    const yt = parseEmbedUrl("https://youtu.be/dQw4w9WgXcQ")!;
    const x = parseEmbedUrl("https://x.com/NASA/status/1234567890")!;
    const { html, providers } = renderEmbeds(
      `<p>Hi</p>${embedPlaceholder(yt)}${embedPlaceholder(x)}`,
    );
    expect(html).toContain('src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ"');
    expect(html).toContain('class="twitter-tweet"');
    expect(providers).toEqual(["youtube", "x"]);
  });

  it("drops placeholders whose URL isn't embeddable", () => {
    const { html } = renderEmbeds(
      '<figure data-embed="youtube" data-src="https://evil.test/x"><a>x</a></figure><p>ok</p>',
    );
    expect(html).toBe("<p>ok</p>");
  });
});
