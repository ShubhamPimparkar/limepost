import { decodeHTML } from "entities";
import { DomUtils, parseDocument } from "htmlparser2";

/** One story from a feed, normalised across RSS 2.0, RDF/RSS 1.0 and Atom. */
export type FeedEntry = {
  url: string;
  title: string;
  summary: string;
  imageUrl: string | null;
  publishedAt: string | null;
};

export type ParsedFeed = { title: string; siteUrl: string | null; entries: FeedEntry[] };

type El = ReturnType<typeof DomUtils.getElementsByTagName>[number];

const lower = (s: string) => s.toLowerCase();

/** True for element nodes (tags), as opposed to text, comments or CDATA. */
const isElement = (node: unknown): node is El =>
  typeof node === "object" && node !== null && "name" in node && "attribs" in node;

function children(el: El, names: string[]): El[] {
  return el.children.filter((c): c is El => isElement(c) && names.includes(lower(c.name)));
}
const first = (el: El, names: string[]) => children(el, names)[0];
const text = (el: El | undefined) => (el ? DomUtils.textContent(el).trim() : "");
const attr = (el: El | undefined, name: string) =>
  el ? (DomUtils.getAttributeValue(el, name) ?? "") : "";

/** Plain text from feed HTML: tags removed, entities decoded, whitespace collapsed. */
export function toPlainText(html: string, max = 400): string {
  const plain = decodeHTML(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
      .replace(/<br\s*\/?>|<\/p>/gi, " ")
      .replace(/<[^>]+>/g, ""),
  )
    .replace(/\s+/g, " ")
    .trim();
  if (plain.length <= max) return plain;
  const cut = plain.slice(0, max);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(" "), max * 0.6)).trimEnd()}…`;
}

/** Lowercase letters and digits only, for spotting the same headline from two feeds. */
export function titleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .slice(0, 200);
}

/** Removes tracking parameters so the same story isn't stored twice under different URLs. */
export function cleanUrl(raw: string, base?: string): string | null {
  try {
    const url = new URL(raw.trim(), base);
    if (url.protocol !== "https:" && url.protocol !== "http:") return null;
    for (const key of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid$|gclid$|mc_|ref$|cmpid$|ocid$)/i.test(key)) url.searchParams.delete(key);
    }
    url.hash = "";
    return url.toString();
  } catch {
    return null;
  }
}

function linkOf(item: El, base?: string): string | null {
  // Atom: <link rel="alternate" href="…"/> (rel defaults to alternate)
  const atomLinks = children(item, ["link"]).filter((l) => attr(l, "href"));
  const alternate = atomLinks.find((l) => !attr(l, "rel") || attr(l, "rel") === "alternate");
  if (alternate) return cleanUrl(attr(alternate, "href"), base);
  // RSS: <link>…</link>
  const rssLink = text(first(item, ["link"]));
  if (rssLink) return cleanUrl(rssLink, base);
  // Fall back to a permalink guid
  const guid = first(item, ["guid"]);
  if (guid && attr(guid, "isPermaLink") !== "false" && /^https?:\/\//.test(text(guid)))
    return cleanUrl(text(guid), base);
  return null;
}

function imageOf(item: El, summaryHtml: string, base?: string): string | null {
  const candidates: string[] = [];
  for (const m of children(item, ["media:content"])) {
    const type = attr(m, "type");
    const medium = attr(m, "medium");
    if (medium === "image" || type.startsWith("image/") || (!type && !medium))
      candidates.push(attr(m, "url"));
  }
  for (const group of children(item, ["media:group"])) {
    for (const m of children(group, ["media:content", "media:thumbnail"]))
      candidates.push(attr(m, "url"));
  }
  for (const t of children(item, ["media:thumbnail"])) candidates.push(attr(t, "url"));
  for (const e of children(item, ["enclosure"]))
    if (attr(e, "type").startsWith("image/")) candidates.push(attr(e, "url"));
  const inline = summaryHtml.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
  if (inline) candidates.push(decodeHTML(inline));

  for (const c of candidates) {
    const url = c ? cleanUrl(c, base) : null;
    if (url?.startsWith("https://")) return url; // https only: we never show mixed content
  }
  return null;
}

function dateOf(item: El): string | null {
  const raw = text(first(item, ["pubdate", "published", "updated", "dc:date", "issued"]));
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Parses an RSS/Atom document. Throws if it isn't a feed. */
export function parseFeedXml(xml: string, feedUrl?: string): ParsedFeed {
  const doc = parseDocument(xml, { xmlMode: true, decodeEntities: true });
  const root = DomUtils.findOne(
    (el) => ["rss", "feed", "rdf:rdf"].includes(lower(el.name)),
    doc.children,
    true,
  );
  if (!root) throw new Error("This URL doesn't return an RSS or Atom feed.");

  const channel =
    lower(root.name) === "feed"
      ? root
      : (DomUtils.findOne((el) => lower(el.name) === "channel", root.children, true) ?? root);
  const feedTitle = toPlainText(text(first(channel, ["title"])), 120);
  const siteUrl = linkOf(channel, feedUrl);

  const items = DomUtils.findAll((el) => ["item", "entry"].includes(lower(el.name)), root.children);
  const entries: FeedEntry[] = [];
  for (const item of items) {
    const url = linkOf(item, feedUrl);
    const title = toPlainText(text(first(item, ["title"])), 200);
    if (!url || title.length < 3) continue;
    const summaryHtml = text(first(item, ["description", "summary", "content:encoded", "content"]));
    entries.push({
      url,
      title,
      summary: toPlainText(summaryHtml, 400),
      imageUrl: imageOf(item, summaryHtml, feedUrl),
      publishedAt: dateOf(item),
    });
  }
  return { title: feedTitle, siteUrl, entries };
}

/**
 * Basic SSRF guard for feed URLs typed in by editors: http(s) only, no localhost or private
 * address literals. (Hostnames that resolve to private IPs are still possible; feeds are added
 * by trusted editors only.)
 */
export function isAllowedFeedUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal")
  )
    return false;
  if (/^(127\.|10\.|0\.|169\.254\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(host)) return false;
  if (host === "::1" || host.startsWith("fc") || host.startsWith("fd") || host.startsWith("fe80"))
    return false;
  return true;
}
