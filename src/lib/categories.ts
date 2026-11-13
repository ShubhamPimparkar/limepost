export type Category = {
  slug: string;
  name: string;
  description: string;
};

/** The eight launch topics. Colours live in globals.css as --topic-<slug>. */
export const categories: readonly Category[] = [
  { slug: "news", name: "News", description: "What's happening in India and the world, today." },
  {
    slug: "tech",
    name: "Tech",
    description: "AI, gadgets, software and the internet, without the jargon.",
  },
  {
    slug: "sports",
    name: "Sports",
    description: "Cricket, football and every game worth following.",
  },
  {
    slug: "movies-tv",
    name: "Movies & TV",
    description: "Reviews, releases and what to watch next.",
  },
  {
    slug: "business",
    name: "Business",
    description: "Markets, money and the companies shaping them.",
  },
  {
    slug: "science",
    name: "Science",
    description: "Space, health, climate and discoveries explained.",
  },
  {
    slug: "lifestyle",
    name: "Lifestyle",
    description: "Food, travel, wellness and everyday life.",
  },
  {
    slug: "gaming",
    name: "Gaming",
    description: "New releases, reviews and the culture around games.",
  },
];

export function getCategory(slug: string): Category | undefined {
  return categories.find((c) => c.slug === slug);
}

/** CSS colour value for a topic, e.g. for inline `style={{ color: topicColor("tech") }}`. */
export function topicColor(slug: string): string {
  return `var(--topic-${slug})`;
}

/** Bright topic colours as hex, for OG images and emails where CSS variables are unavailable. */
export const topicHex: Record<string, string> = {
  news: "#ff5b4f",
  tech: "#4d9fff",
  sports: "#2bd98a",
  "movies-tv": "#ffb224",
  business: "#8b9cff",
  science: "#2dd4e8",
  lifestyle: "#ff7ac8",
  gaming: "#c084fc",
};
