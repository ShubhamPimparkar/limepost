"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Shown when a public page fails to render. The header and footer stay in place. */
export default function SiteError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="mx-auto flex max-w-2xl flex-col items-start gap-5 px-4 py-24 sm:px-6">
      <p className="font-display text-accent-ink text-7xl font-bold">Oops</p>
      <h1 className="font-display text-4xl font-bold tracking-tight">Something went wrong</h1>
      <p className="text-muted text-lg">
        This page didn&apos;t load properly. Try again, or come back in a minute.
        {error.digest ? (
          <span className="mt-2 block text-sm">Reference: {error.digest}</span>
        ) : null}
      </p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="bg-accent text-accent-foreground h-12 rounded-full px-6 font-semibold"
        >
          Try again
        </button>
        <Link
          href="/"
          className="border-border hover:bg-surface-2 flex h-12 items-center rounded-full border px-6 font-semibold"
        >
          Back to home
        </Link>
      </div>
    </div>
  );
}
