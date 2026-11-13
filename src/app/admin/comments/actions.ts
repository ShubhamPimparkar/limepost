"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { createClient } from "@/lib/supabase/server";

const Input = z.object({
  id: z.uuid(),
  action: z.enum(["publish", "hide", "delete", "clear"]),
});

/** Publish, hide, delete or clear reports on a comment. Editors only; RLS enforces it too. */
export async function moderateComment(formData: FormData) {
  const viewer = await requireStaff("/admin/comments");
  if (!isEditorRole(viewer.profile.role)) return;
  const parsed = Input.safeParse({ id: formData.get("id"), action: formData.get("action") });
  if (!parsed.success) return;
  const { id, action } = parsed.data;
  const supabase = await createClient();

  if (action === "delete") {
    await supabase.from("comments").delete().eq("id", id);
  } else if (action === "hide") {
    await supabase
      .from("comments")
      .update({ status: "hidden", held_reason: "moderator" })
      .eq("id", id);
  } else {
    // "publish" approves a held comment; "clear" keeps a reported one up. Both mark it reviewed.
    await supabase
      .from("comments")
      .update({ status: "published", held_reason: "approved" })
      .eq("id", id);
  }
  revalidatePath("/admin/comments");
  revalidatePath("/admin", "layout");
}
