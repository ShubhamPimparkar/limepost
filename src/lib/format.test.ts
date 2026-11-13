import { describe, expect, it } from "vitest";
import { formatCount, formatDate, formatReads, formatRelative, readingTime } from "./format";

describe("formatDate", () => {
  it("formats in Indian time", () => {
    // 20:00 UTC is 01:30 the next day in IST.
    expect(formatDate("2026-11-10T20:00:00Z")).toBe("11 Nov 2026");
  });
});

describe("readingTime", () => {
  it("is at least one minute", () => {
    expect(readingTime("<p>Short.</p>")).toBe(1);
  });

  it("ignores tags and rounds up", () => {
    const html = `<p>${"word ".repeat(441)}</p>`;
    expect(readingTime(html)).toBe(3);
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-11-12T12:00:00Z");
  it("describes recent times", () => {
    expect(formatRelative("2026-11-12T11:59:40Z", now)).toBe("just now");
    expect(formatRelative("2026-11-12T11:48:00Z", now)).toBe("12 min ago");
    expect(formatRelative("2026-11-12T09:00:00Z", now)).toBe("3 h ago");
    expect(formatRelative("2026-11-10T12:00:00Z", now)).toBe("2 d ago");
  });
});

describe("formatCount / formatReads", () => {
  it("abbreviates large numbers", () => {
    expect(formatCount(950)).toBe("950");
    expect(formatCount(1234)).toBe("1.2K");
    expect(formatCount(2_500_000)).toBe("2.5M");
    expect(formatCount(-3)).toBe("0");
  });
  it("pluralises reads", () => {
    expect(formatReads(1)).toBe("1 read");
    expect(formatReads(1500)).toBe("1.5K reads");
  });
});
