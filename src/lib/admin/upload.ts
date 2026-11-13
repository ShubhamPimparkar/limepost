import { createClient } from "@/lib/supabase/client";

const MAX_BYTES = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif", "image/gif"];

/** Uploads to Supabase Storage (post-images/<user id>/<random>.<ext>) and returns the public URL. */
export async function uploadPostImage(file: File): Promise<string> {
  if (!TYPES.includes(file.type)) throw new Error("Use a JPEG, PNG, WebP, AVIF or GIF image.");
  if (file.size > MAX_BYTES) throw new Error("Images must be 5 MB or smaller.");

  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Your session has expired. Sign in again to upload.");

  const ext = file.type.split("/")[1]?.replace("jpeg", "jpg") ?? "jpg";
  const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage
    .from("post-images")
    .upload(path, file, { cacheControl: "31536000", contentType: file.type, upsert: false });
  if (error) throw new Error(`Upload failed: ${error.message}`);

  return supabase.storage.from("post-images").getPublicUrl(path).data.publicUrl;
}
