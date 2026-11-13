"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/auth/roles";
import { absoluteUrl } from "@/lib/seo/url";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { ok: boolean; message: string } | null;

const callbackUrl = (next: string) =>
  absoluteUrl(`/auth/callback?next=${encodeURIComponent(next)}`);

export async function signInWithEmail(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const parsed = z.string().trim().email().max(254).safeParse(formData.get("email"));
  if (!parsed.success) return { ok: false, message: "Enter a valid email address." };

  const next = safeNextPath(formData.get("next"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: callbackUrl(next), shouldCreateUser: true },
  });

  if (error) {
    const rateLimited = error.status === 429 || /rate limit/i.test(error.message);
    return {
      ok: false,
      message: rateLimited
        ? "Too many sign-in emails were sent. Wait a few minutes and try again."
        : "We couldn't send the sign-in email. Please try again.",
    };
  }
  return { ok: true, message: `Check ${parsed.data} for a sign-in link. It expires in an hour.` };
}

export async function signInWithProvider(formData: FormData) {
  const provider = z.enum(["google", "github"]).safeParse(formData.get("provider"));
  const next = safeNextPath(formData.get("next"));
  if (!provider.success) redirect("/login?error=provider");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: provider.data,
    options: { redirectTo: callbackUrl(next) },
  });
  if (error || !data.url) redirect(`/login?error=provider&next=${encodeURIComponent(next)}`);
  redirect(data.url);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
