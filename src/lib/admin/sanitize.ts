import sanitizeHtml from "sanitize-html";
import { parseEmbedUrl } from "@/lib/embeds";

/**
 * Everything the editor can produce, and nothing else. Runs on the server before every save,
 * so stored HTML is safe to render even if someone bypasses the editor.
 */
const options: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "h2",
    "h3",
    "strong",
    "b",
    "em",
    "i",
    "s",
    "u",
    "a",
    "ul",
    "ol",
    "li",
    "blockquote",
    "code",
    "pre",
    "br",
    "hr",
    "img",
    "figure",
    "figcaption",
  ],
  allowedAttributes: {
    a: ["href", "rel", "target"],
    img: ["src", "alt", "width", "height", "loading"],
    figure: ["data-embed", "data-src"],
  },
  allowedSchemes: ["https", "http", "mailto"],
  allowedSchemesByTag: { img: ["https"] },
  allowProtocolRelative: false,
  transformTags: {
    a: (tagName, attribs) => {
      const href = attribs.href ?? "";
      const out: Record<string, string> = { href };
      if (/^https?:\/\//i.test(href)) {
        out.rel = "noopener noreferrer";
        out.target = "_blank";
      }
      return { tagName, attribs: out };
    },
    img: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, loading: "lazy", alt: attribs.alt ?? "" },
    }),
    // Embeds survive only as validated placeholders (see src/lib/embeds.ts).
    figure: (tagName, attribs) => {
      const embed = attribs["data-embed"] ? parseEmbedUrl(attribs["data-src"]) : null;
      const out: Record<string, string> = {};
      if (embed) {
        out["data-embed"] = embed.provider;
        out["data-src"] = embed.url;
      }
      return { tagName, attribs: out };
    },
    h1: "h2",
  },
  exclusiveFilter: (frame) =>
    frame.tag === "p" && !frame.text.trim() && !frame.mediaChildren.length,
};

export function sanitizePostHtml(html: string): string {
  return sanitizeHtml(html, options).trim();
}
