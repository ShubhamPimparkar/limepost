/**
 * Splits article HTML after the Nth top-level paragraph so something (an in-article ad) can sit
 * between the halves. Never splits inside lists, quotes, tables, figures or embeds, and returns
 * null for short articles where a mid-article break would feel cramped.
 */
const CONTAINERS = ["blockquote", "ul", "ol", "table", "figure", "div", "aside", "section"];

export function splitAfterParagraph(
  html: string,
  after = 3,
  minParagraphs = 6,
): [string, string] | null {
  const total = (html.match(/<\/p>/gi) ?? []).length;
  if (total < minParagraphs) return null;

  const tag = /<(\/?)([a-z0-9]+)\b[^>]*?(\/?)>/gi;
  let depth = 0;
  let seen = 0;
  for (let m = tag.exec(html); m; m = tag.exec(html)) {
    const [, closing, rawName, selfClosing] = m;
    const name = rawName!.toLowerCase();
    if (CONTAINERS.includes(name) && !selfClosing) depth += closing ? -1 : 1;
    if (closing && name === "p" && depth === 0 && ++seen === after) {
      const at = m.index + m[0].length;
      const rest = html.slice(at);
      return rest.trim() ? [html.slice(0, at), rest] : null;
    }
  }
  return null;
}
