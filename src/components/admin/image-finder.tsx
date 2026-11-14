"use client";

import { ExternalLink, Search, Sparkles } from "lucide-react";
import { useState, useTransition } from "react";
import {
  autoCover,
  findFreeImages,
  importCover,
  suggestImageQueries,
} from "@/app/admin/images/actions";
import type { ImportedCover } from "@/lib/images/import";
import type { FreeImage } from "@/lib/images/openverse";
import { cn } from "@/lib/utils";

type Context = { title: string; excerpt: string; topic: string };

const small =
  "border-border hover:bg-surface-2 flex h-9 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold disabled:opacity-50";

/**
 * Finds free, reusable images (Openverse: Wikimedia Commons, WordPress Photos, Flickr CC, NASA…)
 * for the story, and imports the chosen one into our storage with its credit line.
 */
export function ImageFinder({
  context,
  disabled,
  onPick,
}: {
  context: Context;
  disabled?: boolean;
  onPick: (cover: ImportedCover) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [images, setImages] = useState<FreeImage[] | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<FreeImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const search = (q: string, nextPage = 1) =>
    start(async () => {
      setError(null);
      setQuery(q);
      const res = await findFreeImages(q, nextPage);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setPage(nextPage);
      setSelected(null);
      setImages((prev) => (nextPage === 1 ? res.images : [...(prev ?? []), ...res.images]));
      if (nextPage === 1 && res.images.length === 0) setError("Nothing found. Try simpler words.");
    });

  const openFinder = () => {
    setOpen(true);
    if (images) return;
    start(async () => {
      setStatus("Thinking of search terms…");
      const { queries } = await suggestImageQueries(context);
      setStatus(null);
      setSuggestions(queries);
      const first = queries[0];
      if (first) search(first);
    });
  };

  const use = (img: FreeImage) =>
    start(async () => {
      setError(null);
      setStatus("Importing…");
      const res = await importCover(img.id);
      setStatus(null);
      if (!res.ok) return setError(res.message);
      onPick(res.cover);
      setOpen(false);
    });

  const pickForMe = () =>
    start(async () => {
      setError(null);
      setStatus("Finding a good image…");
      const res = await autoCover(context);
      setStatus(null);
      if (!res.ok) return setError(res.message);
      onPick(res.cover);
      setOpen(false);
    });

  const noTitle = !context.title.trim();

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => (open ? setOpen(false) : openFinder())}
          disabled={disabled || noTitle}
          className={small}
          aria-expanded={open}
        >
          <Search aria-hidden className="size-3.5" />
          {open ? "Close search" : "Find free image"}
        </button>
        <button
          type="button"
          onClick={pickForMe}
          disabled={disabled || noTitle || pending}
          className={small}
        >
          <Sparkles aria-hidden className="size-3.5" />
          Pick one for me
        </button>
      </div>
      {noTitle ? <p className="text-muted text-xs">Add a headline to search for images.</p> : null}

      {status || error ? (
        <p
          role={error ? "alert" : "status"}
          className={cn("text-xs", error ? "text-[var(--topic-news)]" : "text-muted")}
        >
          {error ?? status}
        </p>
      ) : null}

      {open ? (
        <div className="border-border bg-background flex flex-col gap-3 rounded-xl border p-3">
          {/* Not a <form>: this sits inside the post editor's form. Enter searches instead of saving. */}
          <div role="search" className="flex gap-2">
            <label htmlFor="image-search" className="sr-only">
              Search free images
            </label>
            <input
              id="image-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                if (query.trim().length >= 2) search(query.trim());
              }}
              placeholder="e.g. airport terminal"
              className="border-border bg-surface focus:border-border-strong h-9 min-w-0 flex-1 rounded-lg border px-3 text-sm outline-none"
            />
            <button
              type="button"
              onClick={() => query.trim().length >= 2 && search(query.trim())}
              disabled={pending}
              className={small}
            >
              Search
            </button>
          </div>

          {suggestions.length > 0 ? (
            <div className="flex flex-wrap gap-1.5">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => search(s)}
                  className={cn(
                    "rounded-full px-2.5 py-1 text-xs",
                    s === query ? "bg-foreground text-background" : "bg-surface-2 hover:underline",
                  )}
                >
                  {s}
                </button>
              ))}
            </div>
          ) : null}

          {images && images.length > 0 ? (
            <>
              <ul className="grid max-h-[420px] grid-cols-2 gap-2 overflow-y-auto pr-1">
                {images.map((img) => (
                  <li key={img.id}>
                    <button
                      type="button"
                      onClick={() => setSelected(img)}
                      aria-pressed={selected?.id === img.id}
                      aria-label={`${img.title}, ${img.licenseLabel}`}
                      className={cn(
                        "relative block w-full overflow-hidden rounded-lg border-2",
                        selected?.id === img.id ? "border-[var(--accent)]" : "border-transparent",
                      )}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- Openverse thumbnails */}
                      <img
                        src={img.thumbnail}
                        alt=""
                        loading="lazy"
                        className="bg-surface-2 aspect-video w-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 rounded bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                        {img.licenseLabel}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => search(query, page + 1)}
                disabled={pending}
                className={small}
              >
                More results
              </button>
            </>
          ) : null}

          {selected ? (
            <div className="border-border flex flex-col gap-2 border-t pt-3 text-xs">
              <p className="font-semibold">{selected.title}</p>
              <p className="text-muted">
                {selected.creator ? `By ${selected.creator} · ` : ""}
                {selected.licenseLabel} · {selected.source}
                {selected.width ? ` · ${selected.width}×${selected.height}` : ""}
              </p>
              <a
                href={selected.landingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-muted hover:text-foreground inline-flex items-center gap-1 underline"
              >
                Check the original <ExternalLink aria-hidden className="size-3" />
              </a>
              <button
                type="button"
                onClick={() => use(selected)}
                disabled={pending}
                className="bg-accent text-accent-foreground h-9 rounded-full text-xs font-semibold disabled:opacity-60"
              >
                {pending ? "Working…" : "Use as cover"}
              </button>
            </div>
          ) : null}

          <p className="text-muted text-[11px] leading-relaxed">
            Free-to-reuse images from Openverse (Wikimedia Commons, WordPress Photos, Flickr CC and
            more). Only licences that allow commercial use; the credit line is added for you. Check
            the original before publishing, especially photos of people.
          </p>
        </div>
      ) : null}
    </div>
  );
}
