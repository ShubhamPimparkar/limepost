import { describe, expect, it } from "vitest";
import { deriveExcerpt, parseTags, slugify, slugifyWhileTyping } from "./text";

describe("deriveExcerpt", () => {
  it("strips tags and headings", () => {
    expect(deriveExcerpt("<h2>Title</h2><p>Hello <b>world</b>.</p>")).toBe("Hello world.");
  });

  it("cuts long text at a word boundary", () => {
    const out = deriveExcerpt(`<p>${"alpha beta ".repeat(40)}</p>`, 50);
    expect(out.length).toBeLessThanOrEqual(51);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});

describe("parseTags", () => {
  it("dedupes, trims and slugifies", () => {
    expect(parseTags("AI, Web dev, ai, #Cricket, ,")).toEqual([
      { slug: "ai", name: "AI" },
      { slug: "web-dev", name: "Web dev" },
      { slug: "cricket", name: "Cricket" },
    ]);
  });

  it("caps the number of tags", () => {
    expect(parseTags("a1,b2,c3,d4", 2)).toHaveLength(2);
  });
});

describe("slugifyWhileTyping", () => {
  it("keeps hyphens, including a trailing one, while typing", () => {
    expect(slugifyWhileTyping("jensen-")).toBe("jensen-");
    expect(slugifyWhileTyping("jensen-caught-again")).toBe("jensen-caught-again");
    expect(slugifyWhileTyping("Jensen Caught ")).toBe("jensen-caught-");
  });

  it("collapses repeats and drops leading hyphens and odd characters", () => {
    expect(slugifyWhileTyping("--a--b!!c")).toBe("a-b-c");
  });

  it("is finished off by slugify on save", () => {
    expect(slugify(slugifyWhileTyping("jensen-caught-"))).toBe("jensen-caught");
  });
});
