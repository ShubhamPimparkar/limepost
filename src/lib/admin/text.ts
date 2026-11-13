import { slugify } from "@/lib/content/toc";

/** First ~160 characters of the body text, cut at a word boundary. */
export function deriveExcerpt(html: string, max = 160): string {
  const text = html
    .replace(/<(h[1-6]|figcaption|figure)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/?(p|div|li|ul|ol|br|blockquote|pre|figure)\b[^>]*>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trimEnd()}…`;
}

/** "AI, Web dev, ai" → [{ slug: "ai", name: "AI" }, { slug: "web-dev", name: "Web dev" }] */
export function parseTags(input: string, limit = 10): { slug: string; name: string }[] {
  const seen = new Set<string>();
  const tags: { slug: string; name: string }[] = [];
  for (const raw of input.split(",")) {
    const name = raw.trim().replace(/^#/, "").slice(0, 40);
    const slug = slugify(name);
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    tags.push({ slug, name });
    if (tags.length >= limit) break;
  }
  return tags;
}

/**
 * Lenient version for typing in the URL field: lowercases, turns spaces and other characters into
 * hyphens and collapses repeats, but keeps a trailing hyphen so the next word can be typed.
 * The final value is cleaned with `slugify` on blur and on save.
 */
export function slugifyWhileTyping(input: string): string {
  return input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+/, "")
    .slice(0, 120);
}

export { slugify };
