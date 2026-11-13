import { describe, expect, it } from "vitest";
import { categories, getCategory, topicColor } from "./categories";

describe("categories", () => {
  it("has the eight launch topics", () => {
    expect(categories).toHaveLength(8);
  });

  it("uses unique, URL-safe slugs", () => {
    const slugs = categories.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    for (const slug of slugs) expect(slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it("finds a category by slug", () => {
    expect(getCategory("tech")?.name).toBe("Tech");
    expect(getCategory("missing")).toBeUndefined();
  });

  it("maps a slug to its CSS variable", () => {
    expect(topicColor("movies-tv")).toBe("var(--topic-movies-tv)");
  });
});
