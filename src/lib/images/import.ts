import { safeFetch } from "@/lib/net";
import type { SupabaseClient } from "@supabase/supabase-js";
import { creditLine, type FreeImage } from "./openverse";
import { trackUnsplashDownload } from "./unsplash";

const MAX_DOWNLOAD = 25 * 1024 * 1024;
const MAX_STORED = 5 * 1024 * 1024; // the post-images bucket limit
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif", "image/avif"];

export type ImportedCover = {
  url: string;
  alt: string;
  credit: string;
  creditUrl: string;
  licenseUrl: string | null;
};

/** Public https hosts only: never fetch localhost or private network addresses. */
function safeImageUrl(raw: string): URL | null {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return null;
    const host = u.hostname;
    if (host === "localhost" || host.endsWith(".local") || host.endsWith(".internal")) return null;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(":")) return null; // IP literals
    return u;
  } catch {
    return null;
  }
}

async function download(url: URL): Promise<{ bytes: Buffer; type: string }> {
  const res = await safeFetch(url.toString(), {
    headers: { "User-Agent": "LimepostNewsroom/1.0", Accept: "image/*" },
    signal: AbortSignal.timeout(20_000),
  });
  if (!res.ok) throw new Error(`The image couldn't be downloaded (${res.status}).`);
  const type = (res.headers.get("content-type") ?? "").split(";")[0]!.trim().toLowerCase();
  if (!TYPES.includes(type)) throw new Error("That file isn't a supported image.");
  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_DOWNLOAD) throw new Error("That image is too large to import.");
  const bytes = Buffer.from(await res.arrayBuffer());
  if (bytes.length > MAX_DOWNLOAD) throw new Error("That image is too large to import.");
  return { bytes, type };
}

/** Resize to at most 1600 px wide WebP (sharp ships with Next.js); keep the original if unavailable. */
async function shrink(bytes: Buffer, type: string): Promise<{ bytes: Buffer; type: string }> {
  if (type === "image/gif") return { bytes, type };
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(bytes)
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer();
    return { bytes: out, type: "image/webp" };
  } catch {
    return { bytes, type };
  }
}

/**
 * Copies a free image into our own storage (so it never disappears or hotlinks) and returns the
 * cover fields, credit line included. `db` is the editor's own client: RLS limits uploads to staff,
 * inside their own folder.
 */
export async function importFreeImage(
  db: SupabaseClient,
  userId: string,
  img: FreeImage,
): Promise<ImportedCover> {
  const credit = {
    alt: img.title !== "Untitled" && img.title !== "Photo" ? img.title.slice(0, 200) : "",
    credit: creditLine(img),
    creditUrl: img.landingUrl,
    licenseUrl: img.licenseUrl,
  };

  // Unsplash: shown straight from Unsplash's CDN (their API terms), with the use reported to them.
  if (img.hotlink) {
    if (!img.url.startsWith("https://images.unsplash.com/"))
      throw new Error("That image's address isn't allowed.");
    await trackUnsplashDownload(img.downloadLocation);
    return { url: img.url, ...credit };
  }

  const url = safeImageUrl(img.url);
  if (!url) throw new Error("That image's address isn't allowed.");
  const original = await download(url);
  const { bytes, type } = await shrink(original.bytes, original.type);
  if (bytes.length > MAX_STORED) throw new Error("That image is over 5 MB even after resizing.");

  const ext = type.split("/")[1]!.replace("jpeg", "jpg");
  const path = `${userId}/free-${img.provider}-${crypto.randomUUID().slice(0, 8)}.${ext}`;
  const { error } = await db.storage
    .from("post-images")
    .upload(path, bytes, { contentType: type, cacheControl: "31536000", upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  return { url: db.storage.from("post-images").getPublicUrl(path).data.publicUrl, ...credit };
}
