"use client";

import { useEffect } from "react";

/** Newsroom error: keeps the sidebar, shows what failed and a retry. */
export default function AdminError({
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
    <div className="flex max-w-xl flex-col items-start gap-4 py-10">
      <h1 className="font-display text-3xl font-bold">This page hit an error</h1>
      <p className="text-muted">
        Nothing was lost. Try again; if it keeps happening, check the server logs
        {error.digest ? ` for reference ${error.digest}` : ""}.
      </p>
      <button
        type="button"
        onClick={reset}
        className="bg-accent text-accent-foreground h-11 rounded-full px-6 text-sm font-semibold"
      >
        Try again
      </button>
    </div>
  );
}
