import { describe, expect, it } from "vitest";
import { localRepository as repo } from "./local";
import { paginate, parsePageParam } from "./paginate";

describe("local content repository", () => {
  it("returns a featured post", async () => {
    const post = await repo.getFeaturedPost();
    expect(post?.featured).toBe(true);
  });

  it("lists latest posts newest first and honours excludeIds", async () => {
    const [first, second] = await repo.getLatestPosts({ limit: 2 });
    expect(first && second).toBeTruthy();
    expect(Date.parse(first!.publishedAt)).toBeGreaterThanOrEqual(Date.parse(second!.publishedAt));
    const rest = await repo.getLatestPosts({ limit: 50, excludeIds: [first!.id] });
    expect(rest.some((p) => p.id === first!.id)).toBe(false);
  });

  it("filters by category", async () => {
    const page = await repo.getPostsByCategory("tech", 1, 12);
    expect(page.items.length).toBeGreaterThan(0);
    expect(page.items.every((p) => p.categorySlug === "tech")).toBe(true);
  });

  it("finds a post with full content and tags", async () => {
    const post = await repo.getPostBySlug("passkeys-explained");
    expect(post?.contentHtml).toContain("<p>");
    expect(post?.tags.length).toBeGreaterThan(0);
    expect(await repo.getPostBySlug("does-not-exist")).toBeNull();
  });

  it("returns related posts without the post itself", async () => {
    const post = (await repo.getPostBySlug("passkeys-explained"))!;
    const related = await repo.getRelatedPosts(post, 4);
    expect(related.length).toBeGreaterThan(0);
    expect(related.some((p) => p.id === post.id)).toBe(false);
  });

  it("searches titles and bodies", async () => {
    const results = await repo.searchPosts("cricket scorecard", 5);
    expect(results[0]?.slug).toBe("how-to-read-a-cricket-scorecard");
    expect(await repo.searchPosts(" ", 5)).toEqual([]);
  });
});

describe("pagination helpers", () => {
  it("slices pages and counts totals", () => {
    const page = paginate([1, 2, 3, 4, 5], 2, 2);
    expect(page).toMatchObject({ items: [3, 4], total: 5, totalPages: 3 });
  });

  it("only accepts page numbers from 2", () => {
    expect(parsePageParam("2")).toBe(2);
    expect(parsePageParam("1")).toBeNull();
    expect(parsePageParam("abc")).toBeNull();
    expect(parsePageParam("-3")).toBeNull();
  });
});
