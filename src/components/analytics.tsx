"use client";

import type { BeforeSendEvent } from "@vercel/analytics";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";

/** Private or per-person pages: never sent to analytics. */
const PRIVATE = /^\/(admin|account|login|auth|newsletter\/(confirm|manage))(\/|$)/;

const clean = (raw: string) => {
  const url = new URL(raw);
  if (PRIVATE.test(url.pathname)) return null;
  url.search = "";
  return url.toString();
};

/**
 * Vercel Web Analytics and Speed Insights: cookieless page views, visitors and real-user speed
 * scores (no consent banner needed).
 * Newsroom and account pages are dropped, and query strings (search terms, email tokens) are
 * stripped so no personal data leaves the site.
 */
export function SiteAnalytics() {
  return (
    <>
      <Analytics
        beforeSend={(event: BeforeSendEvent) => {
          const url = clean(event.url);
          return url ? { ...event, url } : null;
        }}
      />
      {/* Real-visitor Core Web Vitals (LCP, CLS, INP) per page, same privacy rules. */}
      <SpeedInsights
        beforeSend={(data) => {
          const url = clean(data.url);
          return url ? { ...data, url } : null;
        }}
      />
    </>
  );
}
