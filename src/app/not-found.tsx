import Link from "next/link";
import { SiteShell } from "@/components/layout/site-shell";

export default function NotFound() {
  return (
    <SiteShell>
      <div className="mx-auto flex max-w-2xl flex-col items-start gap-5 px-4 py-24 sm:px-6">
        <p className="font-display text-accent-ink text-7xl font-bold">404</p>
        <h1 className="font-display text-4xl font-bold tracking-tight">
          We couldn&apos;t find that page
        </h1>
        <p className="text-muted text-lg">
          It may have moved or been removed. Try searching, or head back to the latest stories.
        </p>
        <div className="flex flex-wrap gap-3">
          <Link
            href="/"
            className="bg-accent text-accent-foreground flex h-12 items-center rounded-full px-6 font-semibold"
          >
            Back to home
          </Link>
          <Link
            href="/search"
            className="border-border hover:bg-surface-2 flex h-12 items-center rounded-full border px-6 font-semibold"
          >
            Search
          </Link>
        </div>
      </div>
    </SiteShell>
  );
}
