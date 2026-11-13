"use client";

import { useEffect } from "react";
import type { EmbedProvider } from "@/lib/embeds";

declare global {
  interface Window {
    twttr?: { widgets?: { load: (el?: Element) => void } };
    instgrm?: { Embeds?: { process: () => void } };
  }
}

const SCRIPTS: Partial<Record<EmbedProvider, string>> = {
  x: "https://platform.twitter.com/widgets.js",
  instagram: "https://www.instagram.com/embed.js",
};

function loadScript(src: string, onReady: () => void) {
  const existing = document.querySelector<HTMLScriptElement>(`script[src="${src}"]`);
  if (existing) {
    // Already on the page (e.g. after client-side navigation): just re-scan.
    if (existing.dataset.loaded) onReady();
    else existing.addEventListener("load", onReady, { once: true });
    return;
  }
  const script = document.createElement("script");
  script.src = src;
  script.async = true;
  script.addEventListener(
    "load",
    () => {
      script.dataset.loaded = "1";
      onReady();
    },
    { once: true },
  );
  document.body.appendChild(script);
}

/**
 * Loads X / Instagram embed scripts only on articles that contain those embeds, and upgrades the
 * placeholder blockquotes into full posts. YouTube needs no script (plain lazy iframe).
 */
export function EmbedLoader({ providers }: { providers: EmbedProvider[] }) {
  const key = providers.join(",");
  useEffect(() => {
    const wanted = key.split(",").filter(Boolean) as EmbedProvider[];
    if (wanted.includes("x")) {
      const dark = document.documentElement.classList.contains("dark");
      document
        .querySelectorAll("blockquote.twitter-tweet:not([data-theme])")
        .forEach((el) => el.setAttribute("data-theme", dark ? "dark" : "light"));
      loadScript(SCRIPTS.x!, () => window.twttr?.widgets?.load());
    }
    if (wanted.includes("instagram")) {
      loadScript(SCRIPTS.instagram!, () => window.instgrm?.Embeds?.process());
    }
  }, [key]);
  return null;
}
