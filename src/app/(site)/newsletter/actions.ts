"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import {
  cleanTopics,
  confirm,
  newsletterReady,
  setSubscribed,
  subscribe,
  updatePreferences,
} from "@/lib/newsletter/subscribers";

export type SignupState = { ok: boolean; message: string } | null;

const Frequency = z.enum(["daily", "weekly"]).catch("weekly");

export async function subscribeAction(
  _prev: SignupState,
  formData: FormData,
): Promise<SignupState> {
  // Bots fill every field; people never see this one.
  if (formData.get("company")) return { ok: true, message: "Check your inbox to confirm." };

  const email = z.string().trim().toLowerCase().email().max(254).safeParse(formData.get("email"));
  if (!email.success) return { ok: false, message: "Enter a valid email address." };
  if (!newsletterReady()) return { ok: false, message: "Sign-ups open soon. Please check back." };

  const result = await subscribe({
    email: email.data,
    frequency: Frequency.parse(formData.get("frequency")),
    topics: cleanTopics(formData.getAll("topics")),
  });
  if (result === "error")
    return { ok: false, message: "We couldn't sign you up just now. Please try again." };
  return {
    ok: true,
    message:
      result === "throttled"
        ? "We just sent you a link. Check your inbox (and spam folder)."
        : `Almost done: check ${email.data} and tap the link to confirm.`,
  };
}

export async function confirmAction(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const sub = await confirm(token);
  redirect(
    sub
      ? `/newsletter/manage?token=${encodeURIComponent(sub.token)}&welcome=1`
      : `/newsletter/manage?token=${encodeURIComponent(token)}`,
  );
}

export type PrefsState = { ok: boolean; message: string } | null;

export async function savePreferences(_prev: PrefsState, formData: FormData): Promise<PrefsState> {
  const token = String(formData.get("token") ?? "");
  const ok = await updatePreferences(token, {
    frequency: Frequency.parse(formData.get("frequency")),
    topics: cleanTopics(formData.getAll("topics")),
  });
  return ok
    ? { ok: true, message: "Preferences saved." }
    : { ok: false, message: "That link has expired." };
}

export async function toggleSubscription(formData: FormData) {
  const token = String(formData.get("token") ?? "");
  const subscribed = formData.get("subscribed") === "1";
  await setSubscribed(token, subscribed);
  redirect(
    `/newsletter/manage?token=${encodeURIComponent(token)}&${subscribed ? "resubscribed" : "unsubscribed"}=1`,
  );
}
