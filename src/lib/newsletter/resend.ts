/**
 * Minimal Resend client (https://resend.com/docs/api-reference). Plain fetch, no SDK.
 * RESEND_API_KEY is required to send; NEWSLETTER_FROM sets the sender
 * (until your domain is verified in Resend, "Limepost <onboarding@resend.dev>" can only send to you).
 */
export type Email = {
  to: string;
  subject: string;
  html: string;
  text: string;
  headers?: Record<string, string>;
};

export const emailConfigured = () => Boolean(process.env.RESEND_API_KEY);
const from = () => process.env.NEWSLETTER_FROM ?? "Limepost <onboarding@resend.dev>";

async function post(path: string, body: unknown): Promise<{ ok: boolean; error?: string }> {
  const key = process.env.RESEND_API_KEY;
  if (!key) return { ok: false, error: "RESEND_API_KEY is not set" };
  try {
    const res = await fetch(`https://api.resend.com${path}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20_000),
    });
    if (res.ok) return { ok: true };
    const detail = (await res.json().catch(() => null)) as { message?: string } | null;
    return { ok: false, error: `${res.status} ${detail?.message ?? res.statusText}` };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  }
}

const shape = (e: Email) => ({
  from: from(),
  to: [e.to],
  subject: e.subject,
  html: e.html,
  text: e.text,
  headers: e.headers,
});

export function sendEmail(email: Email) {
  return post("/emails", shape(email));
}

/** Sends up to 100 emails per request (Resend's batch limit). */
export async function sendBatch(
  emails: Email[],
): Promise<{ sent: number; failed: number; errors: string[] }> {
  let sent = 0;
  let failed = 0;
  const errors: string[] = [];
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    const result = await post("/emails/batch", chunk.map(shape));
    if (result.ok) sent += chunk.length;
    else {
      failed += chunk.length;
      if (result.error) errors.push(result.error);
    }
  }
  return { sent, failed, errors };
}
