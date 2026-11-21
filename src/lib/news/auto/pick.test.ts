import { describe, expect, it } from "vitest";
import { rankCandidates, type Candidate } from "./pick";

const now = Date.parse("2026-11-21T10:00:00Z");
const c = (
  id: string,
  title: string,
  sourceId: string,
  hoursAgo = 1,
  categorySlug = "news",
): Candidate => ({
  id,
  title,
  url: `https://example.com/${id}`,
  summary: "",
  sourceId,
  sourceName: sourceId,
  categoryId: 1,
  categorySlug,
  publishedAt: new Date(now - hoursAgo * 3_600_000).toISOString(),
});

describe("rankCandidates", () => {
  const a = c("a", "RBI keeps repo rate unchanged at 6.5 per cent in policy review", "s1");
  const b = c("b", "Local bakery wins award for best croissant in town", "s2");
  const pool = [
    { title: a.title, sourceId: "s1" },
    { title: "RBI keeps repo rate unchanged at 6.5% in its policy review", sourceId: "s3" },
    { title: "Repo rate unchanged: RBI policy review keeps 6.5 per cent", sourceId: "s4" },
    { title: b.title, sourceId: "s2" },
  ];

  it("ranks stories several outlets cover first", () => {
    const ranked = rankCandidates([b, a], {
      now,
      pool,
      recentPostTitles: [],
      topicCountsToday: {},
    });
    expect(ranked[0]!.id).toBe("a");
    expect(ranked[0]!.outlets).toBeGreaterThan(1);
  });

  it("drops stories already on the site", () => {
    const ranked = rankCandidates([a, b], {
      now,
      pool,
      recentPostTitles: ["RBI keeps repo rate unchanged at 6.5 per cent"],
      topicCountsToday: {},
    });
    expect(ranked.map((r) => r.id)).toEqual(["b"]);
  });

  it("prefers topics that haven't had a story today", () => {
    const x = c(
      "x",
      "Government announces new railway line connecting two districts",
      "s1",
      1,
      "news",
    );
    const y = c(
      "y",
      "Startup raises funding round to expand electric scooter network",
      "s2",
      1,
      "business",
    );
    const ranked = rankCandidates([x, y], {
      now,
      pool: [],
      recentPostTitles: [],
      topicCountsToday: { news: 2 },
    });
    expect(ranked[0]!.id).toBe("y");
  });
});
