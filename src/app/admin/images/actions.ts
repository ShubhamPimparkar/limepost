"use server";

import { z } from "zod";
import { imageQueries } from "@/lib/ai/image-query";
import { isStaffRole } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { pickCover } from "@/lib/images/auto";
import { importFreeImage, type ImportedCover } from "@/lib/images/import";
import { getFreeImage, searchFreeImages, type FreeImage } from "@/lib/images/openverse";
import { createClient } from "@/lib/supabase/server";

async function staffUser() {
  const viewer = await getViewer();
  return viewer?.profile && isStaffRole(viewer.profile.role) ? viewer : null;
}

const message = (err: unknown) =>
  err instanceof Error ? err.message : "Something went wrong. Try again.";

const Context = z.object({
  title: z.string().trim().max(200),
  excerpt: z.string().trim().max(600).default(""),
  topic: z.string().trim().max(60).default(""),
});

export async function suggestImageQueries(
  input: z.input<typeof Context>,
): Promise<{ queries: string[]; ai: boolean }> {
  if (!(await staffUser())) return { queries: [], ai: false };
  const parsed = Context.safeParse(input);
  if (!parsed.success) return { queries: [], ai: false };
  return imageQueries(parsed.data);
}

export type FindResult = { ok: true; images: FreeImage[] } | { ok: false; message: string };

export async function findFreeImages(query: string, page = 1): Promise<FindResult> {
  if (!(await staffUser())) return { ok: false, message: "Sign in again to search images." };
  const q = z.string().trim().min(2).max(100).safeParse(query);
  if (!q.success) return { ok: false, message: "Type at least two letters to search." };
  try {
    return { ok: true, images: await searchFreeImages(q.data, page) };
  } catch (err) {
    return { ok: false, message: message(err) };
  }
}

export type ImportResult = { ok: true; cover: ImportedCover } | { ok: false; message: string };

export async function importCover(id: string): Promise<ImportResult> {
  const viewer = await staffUser();
  if (!viewer) return { ok: false, message: "Sign in again to import images." };
  try {
    const img = await getFreeImage(id);
    if (!img) return { ok: false, message: "That image is no longer available for reuse." };
    const cover = await importFreeImage(await createClient(), viewer.userId, img);
    return { ok: true, cover };
  } catch (err) {
    return { ok: false, message: message(err) };
  }
}

/** Picks and imports the best match for a story by itself (used by the "Pick one for me" button). */
export async function autoCover(input: z.input<typeof Context>): Promise<ImportResult> {
  const viewer = await staffUser();
  if (!viewer) return { ok: false, message: "Sign in again to import images." };
  const parsed = Context.safeParse(input);
  if (!parsed.success || !parsed.data.title) return { ok: false, message: "Add a headline first." };
  try {
    const cover = await pickCover(await createClient(), viewer.userId, parsed.data);
    return cover
      ? { ok: true, cover }
      : { ok: false, message: "No suitable free image found. Try a search." };
  } catch (err) {
    return { ok: false, message: message(err) };
  }
}
