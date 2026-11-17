"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: unknown[];
  }
}

/** One AdSense unit. Re-mounts on client-side navigation so each page view requests a fresh ad. */
type Props = { client: string; slot: string; format?: string; layout?: string };

export function AdUnit(props: Props) {
  const pathname = usePathname();
  return <Unit key={pathname} {...props} />;
}

function Unit({ client, slot, format = "auto", layout }: Props) {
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
      data-ad-format={format}
      data-ad-layout={layout}
      data-full-width-responsive={format === "auto" ? "true" : undefined}
      style={layout === "in-article" ? { textAlign: "center" } : undefined}
    />
  );
}
