export const siteConfig = {
  name: "Limepost",
  tagline: "Stories on everything that matters",
  description:
    "Limepost covers news, tech, sports, movies, business, science, lifestyle and gaming — explained clearly, updated daily.",
  // Set NEXT_PUBLIC_SITE_URL to the real domain in production. On Vercel, the project's production
  // domain is the fallback so canonical URLs and sitemaps never point at localhost.
  url:
    process.env.NEXT_PUBLIC_SITE_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000"),
  locale: "en_IN",
  /** Shown on contact, privacy and advertise pages. */
  contactEmail: process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "",
} as const;
