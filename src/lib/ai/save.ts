import type { SupabaseClient } from "@supabase/supabase-js";
import { slugify } from "@/lib/admin/text";

/** Inserts a post, adding -2, -3… (then a random suffix) to the slug until it is unique. */
export async function insertPostWithUniqueSlug(
  db: SupabaseClient,
  title: string,
  row: Record<string, unknown>,
): Promise<{ id: string; slug: string } | null> {
  const base = slugify(title).slice(0, 80).replace(/-+$/, "") || "story";
  for (let attempt = 0; attempt < 6; attempt++) {
    const slug =
      attempt === 0
        ? base
        : attempt < 5
          ? `${base}-${attempt + 1}`
          : `${base}-${crypto.randomUUID().slice(0, 6)}`;
    const { data, error } = await db
      .from("posts")
      .insert({ ...row, title, slug })
      .select("id, slug")
      .single();
    if (!error) return data as { id: string; slug: string };
    if (error.code !== "23505") return null;
  }
  return null;
}

/** Creates any missing tags and links them to the post. */
export async function syncDraftTags(db: SupabaseClient, postId: string, names: string[]) {
  if (names.length === 0) return;
  const wanted = names.map((name) => ({ name, slug: slugify(name) })).filter((t) => t.slug);
  const slugs = wanted.map((t) => t.slug);
  const { data: found } = await db.from("tags").select("slug").in("slug", slugs);
  const have = new Set(((found ?? []) as { slug: string }[]).map((t) => t.slug));
  const missing = wanted.filter((t) => !have.has(t.slug));
  if (missing.length) await db.from("tags").insert(missing);
  const { data: rows } = await db.from("tags").select("id").in("slug", slugs);
  const links = ((rows ?? []) as { id: string }[]).map((t) => ({ post_id: postId, tag_id: t.id }));
  if (links.length) await db.from("post_tags").insert(links);
}

/** Post columns for an imported cover image. */
export const coverColumns = (
  cover: {
    url: string;
    alt: string;
    credit: string;
    creditUrl: string;
    licenseUrl: string | null;
  } | null,
  title: string,
) =>
  cover
    ? {
        cover_image: cover.url,
        cover_alt: cover.alt || title,
        cover_credit: cover.credit,
        cover_credit_url: cover.creditUrl,
        cover_license_url: cover.licenseUrl,
      }
    : {};
