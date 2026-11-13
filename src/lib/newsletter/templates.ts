import { getCategory, topicHex } from "@/lib/categories";
import type { PostSummary } from "@/lib/content";
import { absoluteUrl, postPath } from "@/lib/seo/url";
import { siteConfig } from "@/lib/site";

/** Emails use a light layout with inline styles: dark mode and CSS support vary too much between mail apps. */

const esc = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

const font =
  "font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

function button(href: string, label: string) {
  return `<a href="${esc(href)}" style="display:inline-block;background:#C8F135;color:#0B0C10;${font}font-weight:700;font-size:16px;text-decoration:none;padding:14px 26px;border-radius:999px">${esc(label)}</a>`;
}

function layout({ preheader, body, footer }: { preheader: string; body: string; footer: string }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light"><title>${esc(siteConfig.name)}</title></head>
<body style="margin:0;padding:0;background:#F2F3EE">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2F3EE"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#FFFFFF;border-radius:16px">
<tr><td style="padding:28px 28px 8px">
<a href="${esc(absoluteUrl("/"))}" style="${font}font-size:24px;font-weight:800;color:#0B0C10;text-decoration:none;letter-spacing:-0.5px"><img src="${esc(absoluteUrl("/logo.png"))}" width="32" height="32" alt="" style="vertical-align:middle;border-radius:8px;margin-right:8px;border:0">${esc(siteConfig.name.toLowerCase())}</a>
</td></tr>
<tr><td style="padding:8px 28px 28px;${font}color:#1A1C22;font-size:16px;line-height:1.6">${body}</td></tr>
</table>
<p style="max-width:600px;margin:16px auto 0;${font}color:#6B7080;font-size:12px;line-height:1.6;text-align:center">${footer}</p>
</td></tr></table>
</body></html>`;
}

export function confirmEmail(confirmUrl: string) {
  const body = `<h1 style="margin:0 0 12px;font-size:26px;line-height:1.2">Confirm your subscription</h1>
<p style="margin:0 0 24px">Tap the button to start getting the ${esc(siteConfig.name)} newsletter. If you didn't ask for this, ignore this email and nothing will happen.</p>
<p style="margin:0 0 24px">${button(confirmUrl, "Yes, subscribe me")}</p>
<p style="margin:0;color:#6B7080;font-size:13px">Or paste this link into your browser:<br><a href="${esc(confirmUrl)}" style="color:#4A6B00;word-break:break-all">${esc(confirmUrl)}</a></p>`;
  return {
    subject: `Confirm your ${siteConfig.name} subscription`,
    html: layout({
      preheader: "One tap to confirm your subscription.",
      body,
      footer: `You received this because someone entered this address at ${esc(siteConfig.url)}.`,
    }),
    text: `Confirm your ${siteConfig.name} subscription:\n${confirmUrl}\n\nIf you didn't ask for this, ignore this email.`,
  };
}

function prefsFooter(manageUrl: string, unsubscribeUrl: string) {
  return `You're subscribed to the ${esc(siteConfig.name)} newsletter.<br><a href="${esc(manageUrl)}" style="color:#6B7080">Change topics or frequency</a> · <a href="${esc(unsubscribeUrl)}" style="color:#6B7080">Unsubscribe</a>`;
}

export function welcomeEmail(opts: {
  frequency: "daily" | "weekly";
  manageUrl: string;
  unsubscribeUrl: string;
}) {
  const when = opts.frequency === "daily" ? "every morning" : "every Sunday morning";
  const body = `<h1 style="margin:0 0 12px;font-size:26px;line-height:1.2">You're in.</h1>
<p style="margin:0 0 16px">Thanks for subscribing. Your first digest arrives ${when}, with the stories worth your time.</p>
<p style="margin:0 0 24px">${button(absoluteUrl("/"), `Read ${siteConfig.name} now`)}</p>`;
  return {
    subject: `Welcome to ${siteConfig.name}`,
    html: layout({
      preheader: `Your digest arrives ${when}.`,
      body,
      footer: prefsFooter(opts.manageUrl, opts.unsubscribeUrl),
    }),
    text: `You're subscribed to ${siteConfig.name}. Your digest arrives ${when}.\n\nChange preferences: ${opts.manageUrl}\nUnsubscribe: ${opts.unsubscribeUrl}`,
  };
}

const formatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "long",
  timeZone: "Asia/Kolkata",
});

export function digestEmail(opts: {
  kind: "daily" | "weekly";
  posts: PostSummary[];
  manageUrl: string;
  unsubscribeUrl: string;
  now?: Date;
}) {
  const { posts, kind } = opts;
  const [lead, ...rest] = posts;
  const date = formatter.format(opts.now ?? new Date());
  const heading =
    kind === "daily" ? `Today on ${siteConfig.name}` : `Your week on ${siteConfig.name}`;
  const utm = (path: string) =>
    absoluteUrl(`${path}?utm_source=newsletter&utm_medium=email&utm_campaign=${kind}`);

  const leadHtml = lead
    ? `<a href="${esc(utm(postPath(lead)))}" style="text-decoration:none;color:#1A1C22;display:block;margin:0 0 8px">
${lead.coverImage ? `<img src="${esc(lead.coverImage.startsWith("http") ? lead.coverImage : absoluteUrl(lead.coverImage))}" alt="${esc(lead.coverAlt ?? "")}" width="544" style="display:block;width:100%;max-width:544px;height:auto;border-radius:12px;margin:0 0 14px">` : ""}
<span style="color:${topicHex[lead.categorySlug] ?? "#4A6B00"};font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">${esc(getCategory(lead.categorySlug)?.name ?? "")}</span>
<span style="display:block;font-size:24px;line-height:1.2;font-weight:800;margin:6px 0 8px">${esc(lead.title)}</span>
<span style="display:block;color:#4B5060">${esc(lead.excerpt)}</span></a>`
    : "";

  const rows = rest
    .map(
      (p) => `<tr><td style="padding:16px 0;border-top:1px solid #E6E7E1">
<a href="${esc(utm(postPath(p)))}" style="text-decoration:none;color:#1A1C22">
<span style="color:${topicHex[p.categorySlug] ?? "#4A6B00"};font-size:11px;font-weight:700;letter-spacing:.06em;text-transform:uppercase">${esc(getCategory(p.categorySlug)?.name ?? "")}</span>
<span style="display:block;font-size:18px;line-height:1.3;font-weight:700;margin-top:4px">${esc(p.title)}</span>
<span style="display:block;color:#6B7080;font-size:14px;margin-top:4px">${p.readingTime} min read</span></a></td></tr>`,
    )
    .join("");

  const body = `<p style="margin:0 0 4px;color:#6B7080;font-size:13px">${esc(date)}</p>
<h1 style="margin:0 0 20px;font-size:26px;line-height:1.2">${esc(heading)}</h1>
${leadHtml}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:12px">${rows}</table>
<p style="margin:24px 0 0">${button(utm("/"), "See all stories")}</p>`;

  const text = [
    `${heading} — ${date}`,
    "",
    ...posts.map((p) => `${p.title}\n${utm(postPath(p))}\n`),
    `Change topics or frequency: ${opts.manageUrl}`,
    `Unsubscribe: ${opts.unsubscribeUrl}`,
  ].join("\n");

  return {
    subject: lead ? `${lead.title}${rest.length ? ` + ${rest.length} more` : ""}` : heading,
    html: layout({
      preheader: lead?.excerpt ?? heading,
      body,
      footer: prefsFooter(opts.manageUrl, opts.unsubscribeUrl),
    }),
    text,
  };
}
