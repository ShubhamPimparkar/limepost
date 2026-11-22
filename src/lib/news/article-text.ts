import "server-only";
import { DomUtils, parseDocument } from "htmlparser2";
import type { AnyNode, Element } from "domhandler";
import { safeFetch } from "@/lib/net";

/**
 * Pulls the readable text of a news article so the AI writer has real facts to work from.
 * The text is only ever sent to the model as background — it is never stored or published.
 */

const MAX_BYTES = 2_000_000;
const MAX_CHARS = 8_000;
const MIN_CHARS = 400;

const DROP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "nav",
  "footer",
  "aside",
  "header",
  "form",
  "iframe",
  "svg",
  "figure",
  "button",
  "template",
]);

const BOILERPLATE =
  /(subscribe|sign up|newsletter|download the app|follow us|also read|read more|click here|cookie|advertisement|all rights reserved|©|whatsapp channel|join our|recommended stories|first published|updated on|log ?in to)/i;

export type ArticleText = {
  text: string;
  method: "json-ld" | "html";
  /** The article's own lead image (og:image and friends), https only. */
  image?: string;
};

export async function fetchArticleText(url: string): Promise<ArticleText | null> {
  try {
    const res = await safeFetch(url, {
      headers: {
        "user-agent":
          "Mozilla/5.0 (compatible; LimepostBot/1.0; +https://limepost.site/about) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36",
        accept: "text/html,application/xhtml+xml",
        "accept-language": "en-IN,en;q=0.9",
      },
      signal: AbortSignal.timeout(12_000),
    });
    if (!res.ok) return null;
    if (!(res.headers.get("content-type") ?? "").includes("html")) return null;
    const html = await readCapped(res);
    return html ? extractArticleText(html, res.url || url) : null;
  } catch {
    return null;
  }
}

async function readCapped(res: Response): Promise<string | null> {
  if (!res.body) return null;
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    chunks.push(value);
    if (size >= MAX_BYTES) {
      await reader.cancel();
      break;
    }
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** Exported for tests. */
export function extractArticleText(html: string, baseUrl?: string): ArticleText | null {
  const doc = parseDocument(html, { decodeEntities: true });
  const image = leadImage(doc.children, baseUrl);

  // 1. Many publishers ship the full story as JSON-LD articleBody.
  for (const s of DomUtils.findAll(
    (el) => el.name === "script" && (el.attribs.type ?? "").includes("ld+json"),
    doc.children,
  )) {
    try {
      const body = findArticleBody(JSON.parse(DomUtils.textContent(s)));
      if (body && body.length >= MIN_CHARS) {
        return { text: tidy(body).slice(0, MAX_CHARS), method: "json-ld", image };
      }
    } catch {
      /* malformed JSON-LD — ignore */
    }
  }

  // 2. Otherwise find the block that holds the most paragraph text.
  DomUtils.findAll((el) => DROP_TAGS.has(el.name), doc.children).forEach((el) =>
    DomUtils.removeElement(el),
  );
  const scores = new Map<Element, number>();
  for (const p of DomUtils.findAll((el) => el.name === "p", doc.children)) {
    const len = clean(DomUtils.textContent(p)).length;
    if (len < 40) continue;
    const parent = p.parent as Element | null;
    if (parent?.type === "tag") scores.set(parent, (scores.get(parent) ?? 0) + len);
    const grand = parent?.parent as Element | null;
    if (grand?.type === "tag") scores.set(grand, (scores.get(grand) ?? 0) + len / 2);
  }
  let best: Element | null = null;
  let bestScore = 0;
  for (const [el, score] of scores) {
    if (score > bestScore) [best, bestScore] = [el, score];
  }
  if (!best) return null;

  const lines: string[] = [];
  const seen = new Set<string>();
  for (const el of DomUtils.findAll(
    (e) => ["p", "h2", "h3", "li", "blockquote"].includes(e.name),
    best.children as AnyNode[],
  )) {
    if (el.name !== "blockquote" && hasAncestor(el, "blockquote", best)) continue;
    const text = clean(DomUtils.textContent(el));
    const min = el.name === "p" || el.name === "blockquote" ? 40 : el.name === "li" ? 15 : 4;
    if (text.length < min || text.length > 3000) continue;
    if (text.length < 120 && BOILERPLATE.test(text)) continue;
    if (seen.has(text)) continue;
    seen.add(text);
    lines.push(el.name === "h2" || el.name === "h3" ? `## ${text}` : text);
  }
  const text = lines.join("\n\n").slice(0, MAX_CHARS);
  return text.length >= MIN_CHARS ? { text, method: "html", image } : null;
}

function findArticleBody(node: unknown, depth = 0): string | null {
  if (!node || depth > 6) return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const found = findArticleBody(n, depth + 1);
      if (found) return found;
    }
    return null;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    if (typeof obj.articleBody === "string") return obj.articleBody;
    for (const key of ["@graph", "mainEntity", "mainEntityOfPage"]) {
      const found = findArticleBody(obj[key], depth + 1);
      if (found) return found;
    }
  }
  return null;
}

function hasAncestor(el: Element, name: string, stop: Element): boolean {
  let cur = el.parent as Element | null;
  while (cur && cur !== stop) {
    if (cur.name === name) return true;
    cur = cur.parent as Element | null;
  }
  return false;
}

const clean = (s: string) => s.replace(/\s+/g, " ").trim();
const tidy = (s: string) =>
  s
    .split(/\n{2,}|\r\n\r\n/)
    .map(clean)
    .filter(Boolean)
    .join("\n\n");

/** The publisher's chosen share image: og:image, twitter:image, image_src, then JSON-LD image. */
function leadImage(nodes: AnyNode[], baseUrl?: string): string | undefined {
  const metas = DomUtils.findAll((el) => el.name === "meta" || el.name === "link", nodes);
  const pick = (keys: string[]) => {
    for (const key of keys) {
      const el = metas.find(
        (m) => (m.attribs.property ?? m.attribs.name ?? m.attribs.rel ?? "").toLowerCase() === key,
      );
      const value = el?.attribs.content ?? el?.attribs.href;
      if (value) return value;
    }
    return undefined;
  };
  let raw = pick([
    "og:image:secure_url",
    "og:image",
    "twitter:image",
    "twitter:image:src",
    "image_src",
  ]);
  if (!raw) {
    for (const s of DomUtils.findAll(
      (el) => el.name === "script" && (el.attribs.type ?? "").includes("ld+json"),
      nodes,
    )) {
      try {
        raw = findImage(JSON.parse(DomUtils.textContent(s)));
        if (raw) break;
      } catch {
        /* ignore */
      }
    }
  }
  if (!raw) return undefined;
  try {
    const url = new URL(raw.trim(), baseUrl);
    return url.protocol === "https:" ? url.toString() : undefined;
  } catch {
    return undefined;
  }
}

function findImage(node: unknown, depth = 0, inImage = false): string | undefined {
  if (!node || depth > 6) return undefined;
  if (typeof node === "string") return inImage && /^https?:\/\//i.test(node) ? node : undefined;
  if (Array.isArray(node)) {
    for (const n of node) {
      const found = findImage(n, depth + 1, inImage);
      if (found) return found;
    }
    return undefined;
  }
  if (typeof node === "object") {
    const obj = node as Record<string, unknown>;
    // Inside an "image" value, an ImageObject's url (or contentUrl) is the picture.
    if (inImage) return findImage(obj.url ?? obj.contentUrl, depth + 1, true);
    for (const key of ["image", "thumbnailUrl"]) {
      const found = findImage(obj[key], depth + 1, true);
      if (found) return found;
    }
    return findImage(obj["@graph"], depth + 1, false);
  }
  return undefined;
}
