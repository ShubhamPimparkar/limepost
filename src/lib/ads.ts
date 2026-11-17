/** Google AdSense configuration. Ads render only when the client ID and the placement's slot ID are set. */
export type AdPlacement = "home" | "article" | "inArticle" | "sidebar" | "listing";

export const adClient = process.env.NEXT_PUBLIC_ADSENSE_CLIENT ?? ""; // "ca-pub-1234567890123456"

const slots: Record<AdPlacement, string | undefined> = {
  home: process.env.NEXT_PUBLIC_ADSENSE_SLOT_HOME,
  article: process.env.NEXT_PUBLIC_ADSENSE_SLOT_ARTICLE,
  inArticle: process.env.NEXT_PUBLIC_ADSENSE_SLOT_IN_ARTICLE,
  sidebar: process.env.NEXT_PUBLIC_ADSENSE_SLOT_SIDEBAR,
  listing: process.env.NEXT_PUBLIC_ADSENSE_SLOT_LISTING,
};

export const adSlot = (placement: AdPlacement) => (adClient ? slots[placement] : undefined);

/** Reserved space per placement, so the page doesn't jump when an ad loads (CLS). */
export const adSizes: Record<AdPlacement, { className: string; label: string }> = {
  home: { className: "min-h-[250px] sm:min-h-[120px]", label: "Responsive banner" },
  article: { className: "min-h-[280px]", label: "End of article · responsive" },
  inArticle: { className: "min-h-[250px]", label: "Mid-article · in-article (fluid)" },
  sidebar: { className: "hidden min-h-[600px] lg:flex", label: "Sidebar 300×600" },
  listing: { className: "min-h-[250px]", label: "In-feed responsive" },
};

/** Dev placeholders show where ads go before AdSense is set up. Never shown in production. */
export const showAdPlaceholders = process.env.NODE_ENV === "development";

/** "ca-pub-123" → "pub-123" for ads.txt. */
export const publisherId = () => adClient.replace(/^ca-/, "");

/** AdSense unit format per placement ("fluid" in-article units blend into the text). */
export const adFormats: Partial<Record<AdPlacement, { format: string; layout?: string }>> = {
  inArticle: { format: "fluid", layout: "in-article" },
};
