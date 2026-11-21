import { describe, expect, it } from "vitest";
import { checkDraft, copiedShare, wordCount } from "./quality";

const filler = (n: number, word = "lorem") =>
  Array.from({ length: n }, (_, i) => `${word}${i}`).join(" ");

describe("quality checks", () => {
  it("counts words in HTML", () => {
    expect(wordCount("<p>One two <a href='x'>three</a></p><h2>Four</h2>")).toBe(4);
  });

  it("measures copied 8-word phrases", () => {
    const source = "the quick brown fox jumps over the lazy dog near the river bank today";
    expect(copiedShare(`<p>${source}</p>`, source)).toBe(1);
    expect(copiedShare(`<p>${filler(40)}</p>`, source)).toBe(0);
  });

  it("rejects short or copied drafts and accepts original ones", () => {
    const title = "A perfectly reasonable headline for a news story";
    expect(checkDraft({ title, html: `<p>${filler(100)}</p>` }, "").ok).toBe(false);
    const source = filler(500, "src");
    expect(checkDraft({ title, html: `<p>${source}</p>` }, source).ok).toBe(false);
    expect(checkDraft({ title, html: `<p>${filler(500)}</p>` }, source).ok).toBe(true);
  });
});
