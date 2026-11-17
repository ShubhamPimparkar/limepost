import { describe, expect, it } from "vitest";
import { splitAfterParagraph } from "./split";

const p = (n: number) => `<p>Paragraph ${n}</p>`;

describe("splitAfterParagraph", () => {
  it("splits after the third top-level paragraph", () => {
    const html = [1, 2, 3, 4, 5, 6].map(p).join("");
    expect(splitAfterParagraph(html)).toEqual([
      [1, 2, 3].map(p).join(""),
      [4, 5, 6].map(p).join(""),
    ]);
  });

  it("skips paragraphs inside quotes and embeds", () => {
    const html = `${p(1)}<blockquote>${p(2)}${p(3)}</blockquote>${p(4)}${p(5)}${p(6)}`;
    const [first] = splitAfterParagraph(html)!;
    expect(first.endsWith(p(5))).toBe(true);
  });

  it("leaves short articles alone", () => {
    expect(splitAfterParagraph([1, 2, 3, 4].map(p).join(""))).toBeNull();
  });
});
