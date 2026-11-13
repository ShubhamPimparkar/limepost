import { describe, expect, it } from "vitest";
import { availableIntents, nextState } from "./workflow";

const now = new Date("2026-11-11T10:00:00Z");

describe("nextState", () => {
  it("lets authors draft and submit, never publish", () => {
    expect(
      nextState({ role: "author", intent: "save", current: null, currentPublishedAt: null, now }),
    ).toEqual({ status: "draft", publishedAt: null });
    expect(
      nextState({
        role: "author",
        intent: "submit",
        current: "draft",
        currentPublishedAt: null,
        now,
      }),
    ).toEqual({ status: "in_review", publishedAt: null });
    expect(
      nextState({
        role: "author",
        intent: "publish",
        current: "draft",
        currentPublishedAt: null,
        now,
      }),
    ).toHaveProperty("error");
    expect(
      nextState({
        role: "author",
        intent: "save",
        current: "published",
        currentPublishedAt: null,
        now,
      }),
    ).toHaveProperty("error");
  });

  it("refuses readers", () => {
    expect(
      nextState({ role: "reader", intent: "save", current: null, currentPublishedAt: null, now }),
    ).toHaveProperty("error");
  });

  it("publishes now, but keeps the original date when re-saving a live post", () => {
    expect(
      nextState({
        role: "editor",
        intent: "publish",
        current: "in_review",
        currentPublishedAt: null,
        now,
      }),
    ).toEqual({ status: "published", publishedAt: now.toISOString() });
    expect(
      nextState({
        role: "editor",
        intent: "publish",
        current: "published",
        currentPublishedAt: "2026-01-01T00:00:00.000Z",
        now,
      }),
    ).toEqual({ status: "published", publishedAt: "2026-01-01T00:00:00.000Z" });
  });

  it("schedules only in the future", () => {
    expect(
      nextState({
        role: "editor",
        intent: "schedule",
        current: "draft",
        currentPublishedAt: null,
        scheduledAt: "2026-11-12T10:00:00Z",
        now,
      }),
    ).toEqual({ status: "scheduled", publishedAt: "2026-11-12T10:00:00.000Z" });
    expect(
      nextState({
        role: "editor",
        intent: "schedule",
        current: "draft",
        currentPublishedAt: null,
        scheduledAt: "2026-11-10T10:00:00Z",
        now,
      }),
    ).toHaveProperty("error");
    expect(
      nextState({
        role: "editor",
        intent: "schedule",
        current: "draft",
        currentPublishedAt: null,
        scheduledAt: "nonsense",
        now,
      }),
    ).toHaveProperty("error");
  });

  it("sends reviewed posts back as drafts", () => {
    expect(
      nextState({
        role: "editor",
        intent: "request_changes",
        current: "in_review",
        currentPublishedAt: null,
        now,
      }),
    ).toEqual({ status: "draft", publishedAt: null });
    expect(
      nextState({
        role: "editor",
        intent: "request_changes",
        current: "draft",
        currentPublishedAt: null,
        now,
      }),
    ).toHaveProperty("error");
  });
});

describe("availableIntents", () => {
  it("matches the role", () => {
    expect(availableIntents("author", "draft")).toEqual(["save", "submit"]);
    expect(availableIntents("author", "published")).toEqual([]);
    expect(availableIntents("editor", "in_review")).toContain("request_changes");
  });
});
