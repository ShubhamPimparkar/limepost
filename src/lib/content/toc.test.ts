import { describe, expect, it } from "vitest";
import { addHeadingIds, slugify } from "./toc";

describe("slugify", () => {
  it("makes URL-safe ids", () => {
    expect(slugify("What your laptop needs!")).toBe("what-your-laptop-needs");
    expect(slugify("Café & crème")).toBe("cafe-creme");
  });
});

describe("addHeadingIds", () => {
  it("adds ids to h2s and lists them", () => {
    const { html, headings } = addHeadingIds(
      "<p>a</p><h2>Why it matters</h2><h2>Why it matters</h2>",
    );
    expect(headings).toEqual([
      { id: "why-it-matters", text: "Why it matters" },
      { id: "why-it-matters-2", text: "Why it matters" },
    ]);
    expect(html).toContain('<h2 id="why-it-matters">');
    expect(html).toContain('<h2 id="why-it-matters-2">');
  });

  it("keeps existing ids", () => {
    const { headings } = addHeadingIds('<h2 id="custom">Title</h2>');
    expect(headings).toEqual([{ id: "custom", text: "Title" }]);
  });
});
