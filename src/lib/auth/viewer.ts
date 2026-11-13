import { cache } from "react";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import type { Role } from "./roles";

export type ViewerProfile = {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  role: Role;
};

export type Viewer = { userId: string; email: string | null; profile: ViewerProfile | null };

/** The signed-in user and their profile, once per request. Null when signed out. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  if (!hasSupabaseEnv()) return null;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data } = await supabase
    .from("profiles")
    .select("id, username, display_name, avatar_url, role")
    .eq("user_id", user.id)
    .maybeSingle();

  const row = data as {
    id: string;
    username: string;
    display_name: string;
    avatar_url: string | null;
    role: Role;
  } | null;
  return {
    userId: user.id,
    email: user.email ?? null,
    profile: row
      ? {
          id: row.id,
          username: row.username,
          displayName: row.display_name,
          avatarUrl: row.avatar_url,
          role: row.role,
        }
      : null,
  };
});
