import type { Author, Post } from "@/lib/content";
import { getCategory } from "@/lib/categories";
import { siteConfig } from "@/lib/site";
import { absoluteUrl, postPath } from "./url";

type JsonLd = Record<string, unknown>;

const ORG_ID = absoluteUrl("/#organization");
const SITE_ID = absoluteUrl("/#website");

export function organizationJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "NewsMediaOrganization",
    "@id": ORG_ID,
    name: siteConfig.name,
    url: absoluteUrl("/"),
    logo: { "@type": "ImageObject", url: absoluteUrl("/logo.png"), width: 512, height: 512 },
  };
}

export function websiteJsonLd(): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": SITE_ID,
    name: siteConfig.name,
    url: absoluteUrl("/"),
    inLanguage: "en-IN",
    publisher: { "@id": ORG_ID },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${absoluteUrl("/search")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: { label: string; href?: string }[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.label,
      ...(item.href ? { item: absoluteUrl(item.href) } : {}),
    })),
  };
}

const personJsonLd = (author: Author): JsonLd => ({
  "@type": "Person",
  name: author.displayName,
  url: absoluteUrl(`/author/${author.username}`),
  ...(author.avatarUrl ? { image: author.avatarUrl } : {}),
});

export function articleJsonLd(post: Post): JsonLd {
  const url = absoluteUrl(postPath(post));
  return {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    "@id": `${url}#article`,
    mainEntityOfPage: url,
    url,
    headline: post.title.slice(0, 110),
    description: post.seoDescription ?? post.excerpt,
    image: [post.coverImage ?? absoluteUrl(`${postPath(post)}/opengraph-image`)],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: [personJsonLd(post.author)],
    publisher: { "@id": ORG_ID },
    articleSection: getCategory(post.categorySlug)?.name,
    keywords: post.tags.map((t) => t.name).join(", "),
    inLanguage: "en-IN",
    isAccessibleForFree: true,
  };
}

export function profilePageJsonLd(author: Author): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    mainEntity: { ...personJsonLd(author), ...(author.bio ? { description: author.bio } : {}) },
  };
}

/** Serialise for a <script> tag; escaping "<" stops content from closing the tag early. */
export function serializeJsonLd(data: JsonLd | JsonLd[]): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
