import type { SupabaseClient } from "@supabase/supabase-js";
import { imageQueries } from "@/lib/ai/image-query";
import { importFreeImage, type ImportedCover } from "./import";
import { searchFreeImages } from "./openverse";

/**
 * Finds a free image for a story and copies it into storage: AI (or keyword) search terms, the
 * best-shaped result for the first query that finds anything. Returns null when nothing fits.
 */
export async function pickCover(
  db: SupabaseClient,
  userId: string,
  context: { title: string; excerpt?: string; topic?: string },
): Promise<ImportedCover | null> {
  const { queries } = await imageQueries(context);
  for (const q of queries) {
    const images = await searchFreeImages(q).catch(() => []);
    const best = images[0];
    if (best) return importFreeImage(db, userId, best);
  }
  return null;
}
