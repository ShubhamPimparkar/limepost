"use client";

import { useEffect } from "react";

/**
 * Counts a read once per story per browser session, after the reader has stayed a few seconds
 * with the tab visible, so bounces and background tabs don't inflate the number.
 */
export function ReadTracker({ postId }: { postId: string }) {
  useEffect(() => {
    const key = `lp:read:${postId}`;
    try {
      if (sessionStorage.getItem(key)) return;
    } catch {
      // Storage blocked: still count, just without the per-session guard.
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    let sent = false;
    const send = () => {
      sent = true;
      try {
        sessionStorage.setItem(key, "1");
      } catch {}
      const body = JSON.stringify({ postId });
      if (!navigator.sendBeacon?.("/api/views", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/views", {
          method: "POST",
          body,
          keepalive: true,
          headers: { "content-type": "application/json" },
        });
      }
    };
    const arm = () => {
      clearTimeout(timer);
      if (sent) return;
      if (document.visibilityState === "visible") timer = setTimeout(send, 4000);
    };
    arm();
    document.addEventListener("visibilitychange", arm);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", arm);
    };
  }, [postId]);

  return null;
}
