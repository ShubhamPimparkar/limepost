"use client";

import { Bookmark, BookmarkCheck } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useBrowserViewer } from "@/lib/auth/use-browser-viewer";
import { loadSupabase } from "@/lib/supabase/lazy";
import { cn } from "@/lib/utils";

const base =
  "border-border hover:bg-surface-2 flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors";

/** Save / unsave a story. Signed-out readers are sent to sign in and brought back. */
export function SaveButton({ postId, path }: { postId: string; path: string }) {
  const viewer = useBrowserViewer();
  const [saved, setSaved] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const profileId = viewer.status === "signed-in" ? viewer.profileId : null;

  useEffect(() => {
    if (!profileId) return;
    let active = true;
    void loadSupabase()
      .then((supabase) =>
        supabase.from("bookmarks").select("post_id").eq("post_id", postId).maybeSingle(),
      )
      .then(({ data }) => active && setSaved(Boolean(data)));
    return () => {
      active = false;
    };
  }, [profileId, postId]);

  if (viewer.status === "loading") {
    return <span aria-hidden className={cn(base, "w-[92px] opacity-0")} />;
  }

  if (viewer.status === "signed-out") {
    return (
      <Link href={`/login?next=${encodeURIComponent(path)}`} className={base}>
        <Bookmark aria-hidden className="size-4" />
        Save
      </Link>
    );
  }

  const toggle = async () => {
    if (busy || saved === null) return;
    setBusy(true);
    const supabase = await loadSupabase();
    const next = !saved;
    setSaved(next);
    const { error } = next
      ? await supabase.from("bookmarks").insert({ post_id: postId })
      : await supabase.from("bookmarks").delete().eq("post_id", postId);
    if (error && error.code !== "23505") setSaved(!next);
    setBusy(false);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={saved === null}
      aria-pressed={saved ?? false}
      className={cn(base, saved && "border-accent text-accent-ink", "disabled:opacity-60")}
    >
      {saved ? (
        <BookmarkCheck aria-hidden className="size-4" />
      ) : (
        <Bookmark aria-hidden className="size-4" />
      )}
      {saved ? "Saved" : "Save"}
    </button>
  );
}
