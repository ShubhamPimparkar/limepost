"use client";

import { useEffect, useState } from "react";
import { hasSessionCookie, loadSupabase } from "@/lib/supabase/lazy";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import type { Role } from "./roles";

export type BrowserViewer =
  | { status: "loading" }
  | { status: "signed-out" }
  | {
      status: "signed-in";
      userId: string;
      profileId: string;
      displayName: string;
      avatarUrl: string | null;
      role: Role;
    };

let pending: Promise<BrowserViewer> | null = null;
let pendingFor: boolean | null = null;

async function load(): Promise<BrowserViewer> {
  const supabase = await loadSupabase();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };
  const { data } = await supabase
    .from("profiles")
    .select("id, display_name, avatar_url, role")
    .eq("user_id", user.id)
    .maybeSingle();
  const row = data as {
    id: string;
    display_name: string;
    avatar_url: string | null;
    role: Role;
  } | null;
  if (!row) return { status: "signed-out" };
  return {
    status: "signed-in",
    userId: user.id,
    profileId: row.id,
    displayName: row.display_name,
    avatarUrl: row.avatar_url,
    role: row.role,
  };
}

/**
 * Who is reading, checked in the browser so public pages stay static and cacheable.
 * One lookup is shared by every component on the page.
 */
export function useBrowserViewer(): BrowserViewer {
  const enabled = hasSupabaseEnv();
  const [viewer, setViewer] = useState<BrowserViewer>(
    enabled ? { status: "loading" } : { status: "signed-out" },
  );

  useEffect(() => {
    if (!enabled) return;
    let active = true;
    let unsubscribe: (() => void) | undefined;
    const refresh = () => {
      // Signing in or out happens on the server; a changed cookie means the cached answer is stale.
      const cookie = hasSessionCookie();
      if (cookie !== pendingFor) pending = null;
      pendingFor = cookie;
      // No session cookie: signed out, and the Supabase client never needs to load.
      pending ??= cookie
        ? load().catch(() => ({ status: "signed-out" }) as const)
        : Promise.resolve({ status: "signed-out" } as const);
      void pending.then((v) => active && setViewer(v));
    };
    refresh();
    if (hasSessionCookie()) {
      void loadSupabase().then((supabase) => {
        if (!active) return;
        const { data: sub } = supabase.auth.onAuthStateChange((event) => {
          if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
            pending = null;
            refresh();
          }
        });
        unsubscribe = () => sub.subscription.unsubscribe();
      });
    }
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [enabled]);

  return viewer;
}
