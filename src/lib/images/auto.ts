import type { SupabaseClient } from "@supabase/supabase-js";
import { imageQueries } from "@/lib/ai/image-query";
import { importFreeImage, type ImportedCover } from "./import";
import { keywordQuery } from "./keywords";
import { imageProviders, searchImages } from "./providers";

/**
 * Finds a free image for a story and copies it into storage: AI (or keyword) search terms, the
 * best-shaped result for the first query that finds anything. Returns null when nothing fits.
 */
export async function pickCover(
  db: SupabaseClient,
  userId: string,
  context: { title: string; excerpt?: string; topic?: string },
  options: { ai?: boolean } = {},
): Promise<ImportedCover | null> {
  // AI search terms are better but cost a Gemini call; the automated desk uses keywords instead.
  const queries =
    options.ai === false
      ? [keywordQuery(context.title), context.topic].filter((q): q is string => Boolean(q))
      : (await imageQueries(context)).queries;
  // Best library first (Unsplash, Pexels when set up, then Openverse), first query that finds anything.
  for (const provider of imageProviders()) {
    for (const q of queries) {
      const images = await searchImages(provider, q).catch(() => []);
      const best = images[0];
      if (best) return importFreeImage(db, userId, best);
    }
  }
  return null;
}
