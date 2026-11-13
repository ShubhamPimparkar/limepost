import { describe, expect, it } from "vitest";
import { parseEmbedUrl } from "@/lib/embeds";
import { draftToHtml, parseDraft } from "./drafts";
import { extractJson } from "./gemini";

const sample = {
  headlines: ["Monsoon arrives early in Kerala", "Hi", "Early monsoon: what it means"],
  standfirst: "The rains reached the coast a week ahead of schedule.",
  sections: [
    { heading: null, paragraphs: ["Intro <b>para</b> & more."] },
    { heading: "Why it matters", paragraphs: ["Farmers plan sowing around it."] },
  ],
  tags: ["Monsoon", "Kerala", ""],
  seoTitle: "x".repeat(90),
  metaDescription: "A short description.",
};

describe("parseDraft", () => {
  it("keeps valid headlines, trims long fields and builds escaped HTML", () => {
    const draft = parseDraft(sample, "gemini-test");
    expect(draft.headlines).toEqual([
      "Monsoon arrives early in Kerala",
      "Early monsoon: what it means",
    ]);
    expect(draft.seoTitle).toHaveLength(70);
    expect(draft.tags).toEqual(["Monsoon", "Kerala"]);
    expect(draft.html).toBe(
      "<p>Intro &lt;b&gt;para&lt;/b&gt; &amp; more.</p><h2>Why it matters</h2><p>Farmers plan sowing around it.</p>",
    );
  });

  it("rejects incomplete replies", () => {
    expect(() => parseDraft({ headlines: [] }, "m")).toThrow();
  });
});

describe("draftToHtml", () => {
  it("never passes model markup through", () => {
    expect(draftToHtml([{ heading: "<script>x</script>", paragraphs: ["ok"] }])).not.toContain(
      "<script>",
    );
  });
});

describe("extractJson", () => {
  it("reads fenced or wrapped JSON", () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Sure! {"a":2} Hope this helps')).toEqual({ a: 2 });
  });

  it("throws when there is no object", () => {
    expect(() => extractJson("no json here")).toThrow();
  });
});

describe("draftToHtml with links and media", () => {
  const sections = [
    {
      heading: null,
      paragraphs: [
        "See [ISRO](https://www.isro.gov.in/) and [a fake page](https://made-up.example/x) today.",
      ],
    },
    { heading: "Watch", paragraphs: ["More below."] },
  ];

  it("links only verified URLs and keeps the anchor text for the rest", () => {
    const html = draftToHtml(sections, { links: new Set(["https://www.isro.gov.in/"]) });
    expect(html).toContain('<a href="https://www.isro.gov.in/">ISRO</a>');
    expect(html).toContain("and a fake page today.");
    expect(html).not.toContain("made-up.example");
  });

  it("places verified embeds after the suggested section (clamped to the last one)", () => {
    const embed = parseEmbedUrl("https://youtu.be/dQw4w9WgXcQ")!;
    const html = draftToHtml(sections, { placed: [{ embed, afterSection: 9 }] });
    expect(
      html.endsWith(
        '<a href="https://www.youtube.com/watch?v=dQw4w9WgXcQ">https://www.youtube.com/watch?v=dQw4w9WgXcQ</a></figure>',
      ),
    ).toBe(true);
  });

  it("ignores malformed media suggestions instead of failing the draft", () => {
    const draft = parseDraft({ ...sample, media: [{ type: "tiktok" }] }, "m");
    expect(draft.media).toEqual([]);
  });
});
