import { HeadlineTicker } from "@/components/layout/headline-ticker";
import Script from "next/script";
import type { ReactNode } from "react";
import { adClient } from "@/lib/ads";
import { JsonLd } from "@/components/json-ld";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { organizationJsonLd, websiteJsonLd } from "@/lib/seo/jsonld";

/** Public chrome: skip link, header, main landmark, footer and site-wide structured data. */
export function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a
        href="#main"
        className="bg-accent text-accent-foreground sr-only z-50 rounded-full px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <SiteHeader />
      <HeadlineTicker />
      <main id="main" className="flex-1">
        {children}
      </main>
      <SiteFooter />
      <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
      {adClient ? (
        <Script
          id="adsense"
          async
          strategy="afterInteractive"
          crossOrigin="anonymous"
          src={`https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${adClient}`}
        />
      ) : null}
    </>
  );
}
