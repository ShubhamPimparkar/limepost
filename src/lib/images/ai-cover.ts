import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { absoluteUrl } from "@/lib/seo/url";
import type { ImportedCover } from "./import";

/**
 * AI-illustrated covers from Cloudflare Workers AI's FLUX.1 [schnell] (Apache-2.0, free daily
 * allowance of about 150 images). Always an illustration, never a photo-like scene: no people, text
 * or logos, so a cover can't pass for a real news photo. Labelled "AI-generated" in the credit.
 */
const MODEL = "@cf/black-forest-labs/flux-1-schnell";

const STYLE =
  "Editorial magazine illustration, flat shapes with soft grain texture, limited muted palette with a warm lemon-yellow accent, clean composition, wide landscape framing. No people, no faces, no hands, no text, no letters, no numbers, no logos, no watermarks.";

export function isAiCoverConfigured(): boolean {
  return Boolean(process.env.CLOUDFLARE_ACCOUNT_ID && process.env.CLOUDFLARE_AI_TOKEN);
}

/** The scene to draw: the AI writer's suggestion, or a safe fallback from the topic. */
export function coverPrompt(input: { idea?: string; title: string; topic: string }): string {
  const scene =
    input.idea?.trim() ||
    `A symbolic still-life about ${input.topic.toLowerCase()} news, inspired by: ${input.title}`;
  // Belt and braces: strip quoted text so nothing asks the model to write words.
  return `${scene.replace(/["“”‘’']/g, "").slice(0, 400)}. ${STYLE}`;
}

export async function generateAiCover(
  db: SupabaseClient,
  input: { idea?: string; title: string; topic: string },
  options: { timeoutMs?: number } = {},
): Promise<ImportedCover | null> {
  if (!isAiCoverConfigured()) return null;
  const account = process.env.CLOUDFLARE_ACCOUNT_ID!;
  const res = await fetch(
    `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(account)}/ai/run/${MODEL}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.CLOUDFLARE_AI_TOKEN}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ prompt: coverPrompt(input), steps: 6 }),
      signal: AbortSignal.timeout(options.timeoutMs ?? 30_000),
    },
  );
  if (!res.ok) throw new Error(`AI cover failed (${res.status})`);
  const data = (await res.json()) as { result?: { image?: string }; success?: boolean };
  const b64 = data.result?.image;
  if (!b64) throw new Error("AI cover came back empty");

  // 1024×1024 → 16:9 centre crop, WebP.
  const sharp = (await import("sharp")).default;
  const bytes = await sharp(Buffer.from(b64, "base64"))
    .resize({ width: 1024, height: 576, fit: "cover", position: "centre" })
    .webp({ quality: 84 })
    .toBuffer();

  const path = `auto-desk/ai-${crypto.randomUUID().slice(0, 12)}.webp`;
  const { error } = await db.storage
    .from("post-images")
    .upload(path, bytes, { contentType: "image/webp", cacheControl: "31536000", upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  return {
    url: db.storage.from("post-images").getPublicUrl(path).data.publicUrl,
    alt: `Illustration for: ${input.title}`.slice(0, 200),
    credit: "Illustration: AI-generated (FLUX.1 [schnell])",
    creditUrl: absoluteUrl("/about#ai"),
    licenseUrl: null,
  };
}
