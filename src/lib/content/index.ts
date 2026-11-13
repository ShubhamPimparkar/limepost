import { hasSupabaseEnv } from "@/lib/supabase/env";
import { localRepository } from "./local";
import { supabaseRepository } from "./supabase";
import type { ContentRepository } from "./types";

/**
 * The one entry point pages use for content.
 * No Supabase env vars → local sample content. With them → live Supabase data.
 */
export const content: ContentRepository = hasSupabaseEnv() ? supabaseRepository : localRepository;

export { PAGE_SIZE, parsePageParam } from "./paginate";
export type { Author, Paginated, Post, PostSummary, SitemapPost, Tag } from "./types";
