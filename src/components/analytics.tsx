"use client";

import type { BeforeSendEvent } from "@vercel/analytics";
import { Analytics } from "@vercel/analytics/next";

/** Private or per-person pages: never sent to analytics. */
const PRIVATE = /^\/(admin|account|login|auth|newsletter\/(confirm|manage))(\/|$)/;

/**
 * Vercel Web Analytics: cookieless page views and visitors (no consent banner needed).
 * Newsroom and account pages are dropped, and query strings (search terms, email tokens) are
 * stripped so no personal data leaves the site.
 */
export function SiteAnalytics() {
  return (
    <Analytics
      beforeSend={(event: BeforeSendEvent) => {
        const url = new URL(event.url);
        if (PRIVATE.test(url.pathname)) return null;
        url.search = "";
        return { ...event, url: url.toString() };
      }}
    />
  );
}
