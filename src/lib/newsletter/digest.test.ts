import { describe, expect, it } from "vitest";
import type { PostSummary } from "@/lib/content";
import { dueKinds, pickFor } from "./digest";
import { cleanTopics } from "./subscribers";
import { digestEmail } from "./templates";

const post = (id: string, categorySlug: string, title = `Story ${id}`): PostSummary => ({
  id,
  slug: `story-${id}`,
  title,
  excerpt: "Excerpt",
  coverImage: null,
  coverAlt: null,
  categorySlug,
  author: { username: "a", displayName: "A", bio: null, avatarUrl: null },
  publishedAt: "2026-11-10T00:00:00Z",
  updatedAt: "2026-11-10T00:00:00Z",
  readingTime: 3,
  featured: false,
  viewCount: 0,
});

describe("dueKinds", () => {
  it("sends weekly only on Sunday in India", () => {
    expect(dueKinds(new Date("2026-11-15T01:30:00Z"))).toEqual(["daily", "weekly"]); // Sun 07:00 IST
    expect(dueKinds(new Date("2026-11-16T01:30:00Z"))).toEqual(["daily"]);
    expect(dueKinds(new Date("2026-11-14T19:00:00Z"))).toEqual(["daily", "weekly"]); // Sun 00:30 IST
  });
});

describe("pickFor", () => {
  const posts = [
    post("1", "tech"),
    post("2", "sports"),
    post("3", "tech"),
    post("4", "news"),
    post("5", "tech"),
  ];
  it("gives everything when no topics are picked", () => {
    expect(pickFor(posts, [], 3).map((p) => p.id)).toEqual(["1", "2", "3"]);
  });
  it("keeps to the reader's topics when there are enough", () => {
    expect(pickFor(posts, ["tech"], 5).map((p) => p.id)).toEqual(["1", "3", "5"]);
  });
  it("tops up thin topics with the best of the rest", () => {
    expect(pickFor(posts, ["news"], 3).map((p) => p.id)).toEqual(["4", "1", "2"]);
  });
});

describe("cleanTopics", () => {
  it("drops unknown slugs and treats all topics as none", () => {
    expect(cleanTopics(["tech", "nope", "tech", 5])).toEqual(["tech"]);
    expect(
      cleanTopics([
        "news",
        "tech",
        "sports",
        "movies-tv",
        "business",
        "science",
        "lifestyle",
        "gaming",
      ]),
    ).toEqual([]);
  });
});

describe("digestEmail", () => {
  it("escapes titles and includes unsubscribe links", () => {
    const mail = digestEmail({
      kind: "weekly",
      posts: [post("1", "tech", "<script>alert(1)</script> & more"), post("2", "news")],
      manageUrl: "https://x.test/manage",
      unsubscribeUrl: "https://x.test/unsub",
    });
    expect(mail.html).not.toContain("<script>");
    expect(mail.html).toContain("&lt;script&gt;");
    expect(mail.html).toContain("https://x.test/unsub");
    expect(mail.text).toContain("Unsubscribe: https://x.test/unsub");
    expect(mail.subject).toContain("+ 1 more");
  });
});
