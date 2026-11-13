"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/** One AdSense unit. Re-mounts on client-side navigation so each page view requests a fresh ad. */
export function AdUnit({ client, slot }: { client: string; slot: string }) {
  const pathname = usePathname();
  return <Unit key={pathname} client={client} slot={slot} />;
}

function Unit({ client, slot }: { client: string; slot: string }) {
  const ref = useRef<HTMLModElement>(null);
  useEffect(() => {
    if (!ref.current || ref.current.dataset.adsbygoogleStatus) return;
    try {
      (window.adsbygoogle = window.adsbygoogle ?? []).push({});
    } catch {
      // Blocked by an ad blocker or not approved yet: leave the reserved space empty.
    }
  }, []);
  return (
    <ins
      ref={ref}
      className="adsbygoogle block w-full"
      data-ad-client={client}
      data-ad-slot={slot}
      data-ad-format="auto"
      data-full-width-responsive="true"
    />
  );
}
