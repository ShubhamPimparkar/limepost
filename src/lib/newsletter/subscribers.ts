import { categories } from "@/lib/categories";
import { absoluteUrl } from "@/lib/seo/url";
import { createAdminClient } from "@/lib/supabase/admin";
import { emailConfigured, sendEmail } from "./resend";
import { confirmEmail, welcomeEmail } from "./templates";

export type Frequency = "daily" | "weekly";

export type Subscriber = {
  id: string;
  email: string;
  status: "pending" | "active" | "unsubscribed";
  frequency: Frequency;
  topics: string[];
  token: string;
};

const COLUMNS = "id, email, status, frequency, topics, token, confirm_sent_at";

export const newsletterReady = () => Boolean(createAdminClient()) && emailConfigured();

export function links(token: string) {
  const t = encodeURIComponent(token);
  return {
    confirmUrl: absoluteUrl(`/newsletter/confirm?token=${t}`),
    manageUrl: absoluteUrl(`/newsletter/manage?token=${t}`),
    // Footer link: a page with a button, so mail scanners that open links can't unsubscribe people.
    unsubscribeUrl: absoluteUrl(`/newsletter/manage?token=${t}&unsubscribe=1`),
    // RFC 8058 one-click (List-Unsubscribe-Post), used by Gmail / Yahoo's unsubscribe button.
    oneClickUrl: absoluteUrl(`/api/newsletter/unsubscribe?token=${t}`),
  };
}

/** Keep only known topic slugs; an empty list means "everything". */
export function cleanTopics(values: unknown[]): string[] {
  const known = new Set(categories.map((c) => c.slug));
  const picked = [
    ...new Set(values.filter((v): v is string => typeof v === "string" && known.has(v))),
  ];
  return picked.length === known.size ? [] : picked;
}

const isUuid = (v: string) => /^[0-9a-f-]{36}$/i.test(v);

function db() {
  const client = createAdminClient();
  if (!client) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return client;
}

export type SubscribeResult = "sent" | "throttled" | "error";

/**
 * Double opt-in: store the address as pending and email a confirmation link. The caller always shows
 * the same "check your inbox" message, so the form never reveals who is subscribed.
 */
export async function subscribe(input: {
  email: string;
  frequency: Frequency;
  topics: string[];
}): Promise<SubscribeResult> {
  const supabase = db();
  const email = input.email.trim().toLowerCase();
  const { data: existing } = await supabase
    .from("newsletter_subscribers")
    .select(COLUMNS)
    .eq("email", email)
    .maybeSingle();
  const row = existing as (Subscriber & { confirm_sent_at: string | null }) | null;

  // Already subscribed: nothing to do (and nothing revealed).
  if (row?.status === "active") return "sent";
  // One confirmation email per address per 2 minutes.
  if (row?.confirm_sent_at && Date.now() - new Date(row.confirm_sent_at).getTime() < 120_000)
    return "throttled";

  const now = new Date().toISOString();
  let token: string;
  if (row) {
    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .update({
        status: "pending",
        frequency: input.frequency,
        topics: input.topics,
        token: crypto.randomUUID(),
        confirm_sent_at: now,
        unsubscribed_at: null,
      })
      .eq("id", row.id)
      .select("token")
      .single();
    if (error || !data) return "error";
    token = (data as { token: string }).token;
  } else {
    const { data, error } = await supabase
      .from("newsletter_subscribers")
      .insert({ email, frequency: input.frequency, topics: input.topics, confirm_sent_at: now })
      .select("token")
      .single();
    if (error || !data) return error?.code === "23505" ? "throttled" : "error";
    token = (data as { token: string }).token;
  }

  const mail = confirmEmail(links(token).confirmUrl);
  const sent = await sendEmail({ to: email, ...mail });
  if (!sent.ok) {
    console.error("newsletter confirm email", sent.error);
    return "error";
  }
  return "sent";
}

export async function getSubscriber(token: string): Promise<Subscriber | null> {
  if (!isUuid(token)) return null;
  const { data } = await db()
    .from("newsletter_subscribers")
    .select(COLUMNS)
    .eq("token", token)
    .maybeSingle();
  return (data as Subscriber | null) ?? null;
}

/** Confirms a pending subscription (and sends a welcome email the first time). */
export async function confirm(token: string): Promise<Subscriber | null> {
  const sub = await getSubscriber(token);
  if (!sub) return null;
  if (sub.status === "active") return sub;
  const { data, error } = await db()
    .from("newsletter_subscribers")
    .update({ status: "active", confirmed_at: new Date().toISOString(), unsubscribed_at: null })
    .eq("id", sub.id)
    .select(COLUMNS)
    .single();
  if (error || !data) return null;
  const active = data as Subscriber;
  const l = links(active.token);
  const mail = welcomeEmail({
    frequency: active.frequency,
    manageUrl: l.manageUrl,
    unsubscribeUrl: l.unsubscribeUrl,
  });
  await sendEmail({ to: active.email, ...mail, headers: unsubscribeHeaders(active.token) });
  return active;
}

export async function updatePreferences(
  token: string,
  prefs: { frequency: Frequency; topics: string[] },
) {
  const sub = await getSubscriber(token);
  if (!sub) return false;
  const { error } = await db()
    .from("newsletter_subscribers")
    .update({ frequency: prefs.frequency, topics: prefs.topics })
    .eq("id", sub.id);
  return !error;
}

export async function setSubscribed(token: string, subscribed: boolean) {
  const sub = await getSubscriber(token);
  if (!sub || sub.status === "pending") return false;
  const { error } = await db()
    .from("newsletter_subscribers")
    .update(
      subscribed
        ? { status: "active", unsubscribed_at: null }
        : { status: "unsubscribed", unsubscribed_at: new Date().toISOString() },
    )
    .eq("id", sub.id);
  return !error;
}

export function unsubscribeHeaders(token: string): Record<string, string> {
  return {
    "List-Unsubscribe": `<${links(token).oneClickUrl}>`,
    "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
  };
}
