import { Search } from "lucide-react";
import Link from "next/link";
import { AccountLink } from "@/components/layout/account-link";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { categories, topicColor } from "@/lib/categories";

export function SiteHeader() {
  return (
    <header className="border-border bg-background/90 sticky top-0 z-40 border-b backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
        <Logo />

        <nav
          aria-label="Topics"
          className="order-last -mx-4 flex w-full gap-1 overflow-x-auto px-4 lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:px-0"
        >
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/${c.slug}`}
              className="hover:bg-surface-2 flex shrink-0 items-center gap-1.5 rounded-full px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
            >
              <span
                aria-hidden
                className="size-2 rounded-full"
                style={{ backgroundColor: topicColor(c.slug) }}
              />
              {c.name}
            </Link>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link
            href="/search"
            aria-label="Search"
            className="border-border hover:bg-surface-2 grid size-11 place-items-center rounded-full border transition-colors"
          >
            <Search aria-hidden className="size-[18px]" />
          </Link>
          <ThemeToggle />
          <AccountLink />
          <Link
            href="/#newsletter"
            className="bg-accent text-accent-foreground hidden h-11 items-center rounded-full px-5 text-sm font-semibold sm:flex"
          >
            Subscribe
          </Link>
        </div>
      </div>
    </header>
  );
}
