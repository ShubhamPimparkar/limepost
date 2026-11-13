export type Heading = { id: string; text: string };

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&[a-z]+;/g, " ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * Adds an id to every <h2> (so the table of contents can link to it) and returns the headings.
 * Existing ids are kept. Duplicate headings get -2, -3 … suffixes.
 */
export function addHeadingIds(html: string): { html: string; headings: Heading[] } {
  const headings: Heading[] = [];
  const seen = new Map<string, number>();

  const out = html.replace(
    /<h2(\s[^>]*)?>([\s\S]*?)<\/h2>/gi,
    (match, attrs: string | undefined, inner: string) => {
      const text = inner.replace(/<[^>]+>/g, "").trim();
      const existing = attrs?.match(/\sid="([^"]+)"/)?.[1];
      if (existing) {
        headings.push({ id: existing, text });
        return match;
      }
      const base = slugify(text) || "section";
      const n = (seen.get(base) ?? 0) + 1;
      seen.set(base, n);
      const id = n === 1 ? base : `${base}-${n}`;
      headings.push({ id, text });
      return `<h2 id="${id}"${attrs ?? ""}>${inner}</h2>`;
    },
  );

  return { html: out, headings };
}
