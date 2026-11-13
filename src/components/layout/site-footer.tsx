import Link from "next/link";
import { Logo } from "@/components/logo";
import { categories } from "@/lib/categories";
import { siteConfig } from "@/lib/site";

const company = [
  { href: "/about", label: "About" },
  { href: "/write-for-us", label: "Write for us" },
  { href: "/advertise", label: "Advertise" },
  { href: "/contact", label: "Contact" },
];

const legal = [
  { href: "/privacy", label: "Privacy" },
  { href: "/terms", label: "Terms" },
  { href: "/rss.xml", label: "RSS feeds" },
];

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: { href: string; label: string }[];
}) {
  return (
    <div className="flex flex-col gap-2.5">
      <h2 className="text-muted text-xs font-semibold tracking-widest uppercase">{title}</h2>
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="hover:text-accent-ink text-sm">
          {l.label}
        </Link>
      ))}
    </div>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();
  const topics = categories.slice(0, 4).map((c) => ({ href: `/${c.slug}`, label: c.name }));

  return (
    <footer className="border-border mt-20 border-t">
      <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-12 px-4 py-12 sm:px-6">
        <div className="flex max-w-xs flex-col gap-3">
          <Logo />
          <p className="text-muted text-sm leading-relaxed">{siteConfig.description}</p>
        </div>
        <div className="flex flex-wrap gap-12">
          <FooterColumn title="Topics" links={topics} />
          <FooterColumn title="Company" links={company} />
          <FooterColumn title="Legal" links={legal} />
        </div>
      </div>
      <div className="border-border border-t">
        <p className="text-muted mx-auto max-w-7xl px-4 py-6 text-xs sm:px-6">
          © {year} {siteConfig.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
