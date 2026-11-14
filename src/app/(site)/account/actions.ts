"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getViewer } from "@/lib/auth/viewer";
import { createClient } from "@/lib/supabase/server";

export type FormState = { ok: boolean; message: string } | null;

const ProfileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Your name needs at least 2 characters.")
    .max(60, "Keep your name under 60 characters."),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{3,30}$/, "Usernames use 3–30 lowercase letters, numbers or underscores."),
  bio: z.string().trim().max(280, "Keep your bio under 280 characters."),
});

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const viewer = await getViewer();
  if (!viewer?.profile) redirect("/login?next=/account");

  const parsed = ProfileSchema.safeParse({
    displayName: formData.get("displayName") ?? "",
    username: formData.get("username") ?? "",
    bio: formData.get("bio") ?? "",
  });
  if (!parsed.success)
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Check the form." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({
      display_name: parsed.data.displayName,
      username: parsed.data.username,
      bio: parsed.data.bio || null,
    })
    .eq("id", viewer.profile.id);

  if (error) {
    if (error.code === "23505")
      return { ok: false, message: "That username is taken. Try another." };
    const reserved = /^reserved_name: (.+)$/.exec(error.message);
    if (reserved?.[1]) return { ok: false, message: reserved[1] };
    return { ok: false, message: "We couldn't save your profile. Please try again." };
  }
  revalidatePath("/account");
  return { ok: true, message: "Profile saved." };
}

export async function removeSaved(formData: FormData) {
  const postId = z.uuid().safeParse(formData.get("postId"));
  if (!postId.success) return;
  const supabase = await createClient();
  await supabase.from("bookmarks").delete().eq("post_id", postId.data);
  revalidatePath("/account");
}

export async function deleteAccount(_prev: FormState, formData: FormData): Promise<FormState> {
  if (formData.get("confirm") !== "DELETE") {
    return { ok: false, message: "Type DELETE in capitals to confirm." };
  }
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_my_account");
  if (error) {
    const staff = /^staff: (.+)$/.exec(error.message);
    return {
      ok: false,
      message: staff?.[1] ?? "We couldn't delete your account. Please try again.",
    };
  }
  // The user no longer exists; clear the session cookie locally.
  await supabase.auth.signOut({ scope: "local" }).catch(() => undefined);
  redirect("/login?error=deleted");
}
