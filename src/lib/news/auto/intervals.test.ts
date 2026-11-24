import { describe, expect, it } from "vitest";
import {
  DEFAULT_TOPIC_INTERVAL,
  TOPIC_INTERVAL_OPTIONS,
  isTopicDue,
  topicRemainingMinutes,
} from "./schedule";
import { categories } from "@/lib/categories";

describe("topic automation intervals", () => {
  it("provides standard hourly interval options including 1 and 2 hours", () => {
    const hours = TOPIC_INTERVAL_OPTIONS.map((o) => o.hours);
    expect(hours).toContain(1);
    expect(hours).toContain(2);
    expect(hours).toContain(3);
    expect(hours).toContain(4);
    expect(DEFAULT_TOPIC_INTERVAL).toBe(2);
  });

  it("determines topic due status accurately based on hourly interval", () => {
    const now = Date.parse("2026-11-24T12:00:00Z");

    // 1-hour interval
    expect(isTopicDue("2026-11-24T10:50:00Z", 1, now)).toBe(true); // 70 min ago
    expect(isTopicDue("2026-11-24T11:00:00Z", 1, now)).toBe(true); // exactly 60 min ago
    expect(isTopicDue("2026-11-24T11:30:00Z", 1, now)).toBe(false); // 30 min ago -> not due

    // 2-hour interval
    expect(isTopicDue("2026-11-24T09:30:00Z", 2, now)).toBe(true); // 2.5 hours ago
    expect(isTopicDue("2026-11-24T10:00:00Z", 2, now)).toBe(true); // 2 hours ago
    expect(isTopicDue("2026-11-24T10:30:00Z", 2, now)).toBe(false); // 1.5 hours ago -> not due

    // Topic with no prior draft
    expect(isTopicDue(null, 2, now)).toBe(true);
    expect(isTopicDue(undefined, 2, now)).toBe(true);
  });

  it("calculates remaining minutes until next due run correctly", () => {
    const now = Date.parse("2026-11-24T12:00:00Z");
    const lastDraftedAt = "2026-11-24T11:15:00Z"; // 45 min ago
    const intervalHours = 2; // 120 min

    const remaining = topicRemainingMinutes(lastDraftedAt, intervalHours, now);
    expect(remaining).toBe(75); // 120 - 45 = 75

    // Overdue or due now returns 0
    expect(topicRemainingMinutes("2026-11-24T09:00:00Z", 2, now)).toBe(0);
    expect(topicRemainingMinutes(null, 2, now)).toBe(0);
  });

  it("correctly identifies all topics from categories", () => {
    const slugs = categories.map((c) => c.slug);
    expect(slugs).toContain("news");
    expect(slugs).toContain("tech");
    expect(slugs).toContain("sports");
    expect(slugs.length).toBeGreaterThanOrEqual(8);
  });
});
