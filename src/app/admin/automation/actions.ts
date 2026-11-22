"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { categories } from "@/lib/categories";
import { fillMissingCovers, isAiCoverConfigured } from "@/lib/images/ai-cover";
import { runAutoDesk } from "@/lib/news/auto/desk";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const Settings = z
  .object({
    mode: z.enum(["off", "draft", "publish"]),
    dailyCap: z.coerce.number().int().min(1).max(30),
    categories: z.array(z.enum(categories.map((c) => c.slug) as [string, ...string[]])),
    authorId: z.string().uuid(),
    startHour: z.coerce.number().int().min(0).max(23),
    endHour: z.coerce.number().int().min(1).max(24),
    sourceImages: z.boolean(),
  })
  .refine((v) => v.endHour > v.startHour, { message: "hours" });

export async function saveAutomation(formData: FormData) {
  const viewer = await requireStaff("/admin/automation");
  if (!isEditorRole(viewer.profile.role)) redirect("/admin");
  const parsed = Settings.safeParse({
    mode: formData.get("mode"),
    dailyCap: formData.get("dailyCap"),
    categories: formData.getAll("categories"),
    authorId: formData.get("authorId"),
    startHour: formData.get("startHour"),
    endHour: formData.get("endHour"),
    sourceImages: formData.get("sourceImages") === "on",
  });
  if (!parsed.success) redirect("/admin/automation?error=invalid");
  const v = parsed.data;

  const supabase = await createClient();
  // The byline must be a staff member.
  const { data: author } = await supabase
    .from("profiles")
    .select("id, role")
    .eq("id", v.authorId)
    .maybeSingle();
  if (!author || (author as { role: string }).role === "reader")
    redirect("/admin/automation?error=author");

  const { error } = await supabase
    .from("newsroom_automation")
    .update({
      mode: v.mode,
      daily_cap: v.dailyCap,
      // Every topic ticked means "all", including topics added later.
      category_slugs: v.categories.length === categories.length ? [] : v.categories,
      author_id: v.authorId,
      start_hour: v.startHour,
      end_hour: v.endHour,
      source_images: v.sourceImages,
      updated_at: new Date().toISOString(),
      updated_by: viewer.profile.id,
    })
    .eq("id", 1);
  if (error) redirect("/admin/automation?error=save");
  revalidatePath("/admin/automation");
  redirect("/admin/automation?saved=1");
}

export type RunState = { ok: boolean; message: string } | null;

/** "Run now": writes one story immediately (ignores working hours and spacing, not the daily cap). */
export async function runDeskNow(): Promise<RunState> {
  const viewer = await requireStaff("/admin/automation");
  if (!isEditorRole(viewer.profile.role)) return { ok: false, message: "Editors only." };
  const db = createAdminClient();
  if (!db) return { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY is not set." };
  let result;
  try {
    result = await runAutoDesk(db, { force: true });
  } catch (err) {
    console.error("[auto-desk] run now failed", err);
    return {
      ok: false,
      message: `The run failed: ${err instanceof Error ? err.message.slice(0, 200) : "unknown error"}`,
    };
  }
  revalidatePath("/admin/automation");
  return {
    ok: result.status === "drafted" || result.status === "published",
    message: result.message,
  };
}

/** Generates AI covers for recent auto drafts that don't have one yet. */
export async function fillCoversNow(): Promise<RunState> {
  const viewer = await requireStaff("/admin/automation");
  if (!isEditorRole(viewer.profile.role)) return { ok: false, message: "Editors only." };
  const db = createAdminClient();
  if (!db) return { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY is not set." };
  if (!isAiCoverConfigured())
    return { ok: false, message: "Add CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_AI_TOKEN first." };
  const filled = await fillMissingCovers(db, { limit: 3, deadline: Date.now() + 240_000 });
  revalidatePath("/admin", "layout");
  return filled > 0
    ? { ok: true, message: `Added ${filled} AI cover${filled === 1 ? "" : "s"}.` }
    : {
        ok: false,
        message:
          "No covers added: either every recent auto draft has one, or Cloudflare didn't answer in time (see the Vercel logs for [ai-cover]).",
      };
}
