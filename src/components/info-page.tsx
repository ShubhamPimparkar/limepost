import type { ReactNode } from "react";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { siteConfig } from "@/lib/site";

/** Layout for About, Contact, Privacy and other static pages. */
export function InfoPage({
  title,
  intro,
  updated,
  children,
}: {
  title: string;
  intro?: string;
  updated?: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-3xl px-4 pt-8 pb-12 sm:px-6">
      <Breadcrumbs
        className="text-muted"
        items={[{ label: "Home", href: "/" }, { label: title }]}
      />
      <h1 className="font-display mt-6 text-4xl font-bold tracking-tight sm:text-5xl">{title}</h1>
      {intro ? <p className="text-muted mt-4 text-xl leading-relaxed">{intro}</p> : null}
      {updated ? <p className="text-muted mt-3 text-sm">Last updated {updated}</p> : null}
      <div className="article-body mt-8">{children}</div>
    </div>
  );
}

/** The contact address as a link, or a neutral line until NEXT_PUBLIC_CONTACT_EMAIL is set. */
export function ContactEmail({ subject }: { subject?: string }) {
  const email = siteConfig.contactEmail;
  if (!email) return <>our contact address (coming soon)</>;
  const href = `mailto:${email}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`;
  return <a href={href}>{email}</a>;
}
