import { describe, expect, it } from "vitest";
import { localRepository } from "@/lib/content/local";
import { articleJsonLd, breadcrumbJsonLd, serializeJsonLd } from "./jsonld";

describe("JSON-LD", () => {
  it("builds a NewsArticle with absolute URLs", async () => {
    const post = (await localRepository.getPostBySlug("passkeys-explained"))!;
    const ld = articleJsonLd(post);
    expect(ld["@type"]).toBe("NewsArticle");
    expect(String(ld.url)).toMatch(/^https?:\/\/.+\/tech\/passkeys-explained$/);
    expect(ld.articleSection).toBe("Tech");
    expect(ld.datePublished).toBe(post.publishedAt);
  });

  it("omits the URL of the current breadcrumb", () => {
    const ld = breadcrumbJsonLd([{ label: "Home", href: "/" }, { label: "Tech" }]);
    const items = ld.itemListElement as Record<string, unknown>[];
    expect(items[0]?.item).toMatch(/^https?:\/\//);
    expect(items[1]?.item).toBeUndefined();
    expect(items[1]?.position).toBe(2);
  });

  it("escapes < so content cannot close the script tag", () => {
    expect(serializeJsonLd({ a: "</script>" })).toBe('{"a":"\\u003c/script>"}');
  });
});
