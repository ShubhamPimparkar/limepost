import { describe, expect, it } from "vitest";
import { sanitizePostHtml } from "./sanitize";

describe("sanitizePostHtml", () => {
  it("removes scripts, handlers and javascript: links", () => {
    const out = sanitizePostHtml(
      '<p onclick="x()">Hi<script>alert(1)</script></p><a href="javascript:alert(1)">bad</a><img src="http://x.test/a.png" onerror="y()">',
    );
    expect(out).not.toMatch(/script|onclick|onerror|javascript:/i);
    expect(out).not.toContain("http://x.test"); // images must be https
  });

  it("keeps editor formatting and hardens external links", () => {
    const out = sanitizePostHtml(
      '<h2>Head</h2><p><strong>b</strong> <a href="https://example.com">link</a></p>',
    );
    expect(out).toContain("<h2>Head</h2>");
    expect(out).toContain('rel="noopener noreferrer"');
    expect(out).toContain('target="_blank"');
  });

  it("drops empty paragraphs", () => {
    expect(sanitizePostHtml("<p></p><p>Text</p><p> </p>")).toBe("<p>Text</p>");
  });

  it("keeps valid embed placeholders and strips bad ones", () => {
    const ok = sanitizePostHtml(
      '<figure data-embed="youtube" data-src="https://youtu.be/dQw4w9WgXcQ" onclick="x()"><a href="https://youtu.be/dQw4w9WgXcQ">v</a></figure>',
    );
    expect(ok).toContain('data-embed="youtube"');
    expect(ok).toContain('data-src="https://www.youtube.com/watch?v=dQw4w9WgXcQ"');
    expect(ok).not.toContain("onclick");
    const bad = sanitizePostHtml(
      '<figure data-embed="youtube" data-src="https://evil.test/v"><a href="https://evil.test/v">v</a></figure>',
    );
    expect(bad).not.toContain("data-embed");
  });
});
