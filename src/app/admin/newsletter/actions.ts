"use server";

import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { candidatePosts, pickFor } from "@/lib/newsletter/digest";
import { emailConfigured, sendEmail } from "@/lib/newsletter/resend";
import { digestEmail } from "@/lib/newsletter/templates";
import { absoluteUrl } from "@/lib/seo/url";

export type TestState = { ok: boolean; message: string } | null;

/** Emails the current digest to the editor who pressed the button. Nobody else gets it. */
export async function sendTestDigest(_prev: TestState, formData: FormData): Promise<TestState> {
  const viewer = await requireStaff("/admin/newsletter");
  if (!isEditorRole(viewer.profile.role) || !viewer.email)
    return { ok: false, message: "Editors only." };
  if (!emailConfigured()) return { ok: false, message: "Add RESEND_API_KEY to send email." };

  const kind = formData.get("kind") === "daily" ? "daily" : "weekly";
  const posts = pickFor(await candidatePosts(kind), [], kind === "daily" ? 6 : 8);
  if (posts.length === 0)
    return {
      ok: false,
      message: `No stories published in the last ${kind === "daily" ? "day" : "week"}.`,
    };

  const mail = digestEmail({
    kind,
    posts,
    manageUrl: absoluteUrl("/newsletter"),
    unsubscribeUrl: absoluteUrl("/newsletter"),
  });
  const result = await sendEmail({ to: viewer.email, ...mail, subject: `[Test] ${mail.subject}` });
  return result.ok
    ? { ok: true, message: `Sent the ${kind} digest to ${viewer.email}.` }
    : { ok: false, message: `Resend said: ${result.error}` };
}
