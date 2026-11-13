import type { SupabaseClient } from "@supabase/supabase-js";

let client: Promise<SupabaseClient> | null = null;

/**
 * The browser Supabase client (~250 KB) is loaded only when a page actually needs it — a signed-in
 * reader, or someone scrolling to the comments — so public pages stay light.
 */
export function loadSupabase(): Promise<SupabaseClient> {
  client ??= import("./client").then((m) => m.createClient());
  return client;
}

/** True when a Supabase session cookie exists, i.e. the visitor might be signed in. */
export function hasSessionCookie(): boolean {
  if (typeof document === "undefined") return false;
  return /(?:^|;\s*)sb-[^=]+-auth-token(?:\.\d+)?=/.test(document.cookie);
}
