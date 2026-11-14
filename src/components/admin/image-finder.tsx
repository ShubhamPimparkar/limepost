"use client";

import { ExternalLink, Search, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";
import { autoCover, findFreeImages, importCover } from "@/app/admin/images/actions";
import type { ImportedCover } from "@/lib/images/import";
import type { FreeImage, ImageProvider } from "@/lib/images/openverse";
import { keywordQuery } from "@/lib/images/keywords";
import { cn } from "@/lib/utils";

type Context = { title: string; excerpt: string; topic: string };

const small =
  "border-border hover:bg-surface-2 flex h-9 items-center justify-center gap-1.5 rounded-full border px-3 text-xs font-semibold disabled:opacity-50";

/**
 * Finds free, reusable images (Openverse: Wikimedia Commons, WordPress Photos, Flickr CC, NASA…)
 * for the story, and imports the chosen one into our storage with its credit line.
 */
const LABELS: Record<ImageProvider, string> = {
  unsplash: "Unsplash",
  pexels: "Pexels",
  openverse: "Openverse",
};

const NOTES: Record<ImageProvider, string> = {
  unsplash:
    "Unsplash License: free for commercial use. Shown from Unsplash with a credit to the photographer, as their terms require.",
  pexels: "Pexels License: free for commercial use. The photographer is credited under the cover.",
  openverse:
    "Creative Commons and public-domain images (Flickr, Wikimedia Commons, WordPress Photos…). Only licences that allow commercial use; the credit line is added for you.",
};

/**
 * A server action call can fail when the site was redeployed while this page stayed open (the
 * page still has the old version's action ids) or when the connection drops.
 */
const staleOrOffline = () =>
  ({
    ok: false,
    message:
      "The newsroom was updated or the connection dropped. Reload the page (Cmd+R / Ctrl+R) and try again.",
  }) as const;

export function ImageFinder({
  context,
  providers,
  disabled,
  onPick,
}: {
  context: Context;
  /** Libraries set up on the server, best first. */
  providers: ImageProvider[];
  disabled?: boolean;
  onPick: (cover: ImportedCover) => void;
}) {
  const [provider, setProvider] = useState<ImageProvider>(providers[0] ?? "openverse");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [images, setImages] = useState<FreeImage[] | null>(null);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<FreeImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dialog = useRef<HTMLDialogElement>(null);

  // The picker is a modal over the editor: it needs room for a real grid and a preview.
  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const search = (q: string, nextPage = 1) =>
    start(async () => {
      setError(null);
      setQuery(q);
      const res = await findFreeImages(provider, q, nextPage).catch(staleOrOffline);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      setPage(nextPage);
      setSelected(null);
      setImages((prev) => (nextPage === 1 ? res.images : [...(prev ?? []), ...res.images]));
      if (nextPage === 1 && res.images.length === 0) setError("Nothing found. Try simpler words.");
    });

  // Opening fills the box with the headline's key words (instant, no AI); nothing is searched until
  // you press Search or Enter.
  const openFinder = () => {
    setOpen(true);
    setQuery((current) => current || keywordQuery(context.title));
  };

  const use = (img: FreeImage) =>
    start(async () => {
      setError(null);
      setStatus("Importing…");
      const res = await importCover(img.id).catch(staleOrOffline);
      setStatus(null);
      if (!res.ok) return setError(res.message);
      onPick(res.cover);
      setOpen(false);
    });

  const pickForMe = () =>
    start(async () => {
      setError(null);
      setStatus("Finding a good image…");
      const res = await autoCover(context).catch(staleOrOffline);
      setStatus(null);
      if (!res.ok) return setError(res.message);
      onPick(res.cover);
      setOpen(false);
    });

  const noTitle = !context.title.trim();

  const message =
    status || error ? (
      <p
        role={error ? "alert" : "status"}
        className={cn("text-xs", error ? "text-[var(--topic-news)]" : "text-muted")}
      >
        {error ?? status}
      </p>
    ) : null;

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={openFinder}
          disabled={disabled || noTitle}
          className={small}
          aria-haspopup="dialog"
        >
          <Search aria-hidden className="size-3.5" />
          Find free image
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
      {open ? null : message}

      <dialog
        ref={dialog}
        onClose={() => setOpen(false)}
        aria-labelledby="image-finder-title"
        className="bg-surface text-foreground border-border m-auto h-[min(780px,calc(100dvh-32px))] w-[min(1120px,calc(100vw-32px))] max-w-none overflow-hidden rounded-[var(--radius-card)] border p-0 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm"
      >
        {open ? (
          <div className="flex h-full flex-col">
            <header className="border-border flex items-start gap-4 border-b px-5 py-4">
              <div className="min-w-0 flex-1">
                <h2 id="image-finder-title" className="font-display text-xl font-bold">
                  Free images
                </h2>
                <p className="text-muted truncate text-sm">For “{context.title}”</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="hover:bg-surface-2 grid size-10 shrink-0 place-items-center rounded-full"
              >
                <X aria-hidden className="size-5" />
              </button>
            </header>

            <div className="border-border flex flex-col gap-3 border-b px-5 py-3">
              {/* Not a <form>: the dialog sits inside the post editor's form. Enter searches. */}
              {providers.length > 1 ? (
                <div role="tablist" aria-label="Image library" className="flex flex-wrap gap-1.5">
                  {providers.map((p) => (
                    <button
                      key={p}
                      type="button"
                      role="tab"
                      aria-selected={p === provider}
                      onClick={() => {
                        if (p === provider) return;
                        setProvider(p);
                        setImages(null);
                        setSelected(null);
                        setError(null);
                      }}
                      className={cn(
                        "h-9 rounded-full px-4 text-sm font-semibold",
                        p === provider
                          ? "bg-foreground text-background"
                          : "border-border hover:bg-surface-2 border",
                      )}
                    >
                      {LABELS[p]}
                    </button>
                  ))}
                </div>
              ) : null}
              <div role="search" className="flex gap-2">
                <label htmlFor="image-search" className="sr-only">
                  Search free images
                </label>
                <input
                  id="image-search"
                  type="search"
                  value={query}
                  autoFocus
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    if (query.trim().length >= 2) search(query.trim());
                  }}
                  placeholder="e.g. airport terminal"
                  className="border-border bg-background focus:border-border-strong h-11 min-w-0 flex-1 rounded-full border px-4 text-sm outline-none"
                />
                <button
                  type="button"
                  onClick={() => query.trim().length >= 2 && search(query.trim())}
                  disabled={pending}
                  className="bg-accent text-accent-foreground h-11 rounded-full px-5 text-sm font-semibold disabled:opacity-60"
                >
                  Search
                </button>
              </div>
              {message}
            </div>

            <div className="flex min-h-0 flex-1 flex-col md:flex-row">
              <div className="min-h-0 flex-1 overflow-y-auto p-5">
                {images && images.length > 0 ? (
                  <>
                    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                      {images.map((img) => (
                        <li key={img.id}>
                          <button
                            type="button"
                            onClick={() => setSelected(img)}
                            onDoubleClick={() => use(img)}
                            aria-pressed={selected?.id === img.id}
                            aria-label={`${img.title}, ${img.licenseLabel}`}
                            className={cn(
                              "group relative block w-full overflow-hidden rounded-xl border-2 transition",
                              selected?.id === img.id
                                ? "border-[var(--accent)]"
                                : "hover:border-border-strong border-transparent",
                            )}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element -- Openverse thumbnails */}
                            <img
                              src={img.thumbnail}
                              alt=""
                              loading="lazy"
                              className="bg-surface-2 aspect-video w-full object-cover"
                            />
                            <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-semibold text-white">
                              {img.licenseLabel}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-5 flex justify-center">
                      <button
                        type="button"
                        onClick={() => search(query, page + 1)}
                        disabled={pending}
                        className={small}
                      >
                        {pending ? "Loading…" : "More results"}
                      </button>
                    </div>
                  </>
                ) : (
                  <p className="text-muted py-16 text-center text-sm">
                    {pending
                      ? "Working…"
                      : "Type a scene, place or object (e.g. airport terminal), then press Search."}
                  </p>
                )}
              </div>

              <aside
                aria-label="Selected image"
                className="border-border flex max-h-[45%] shrink-0 flex-col gap-3 overflow-y-auto border-t p-5 md:max-h-none md:w-80 md:border-t-0 md:border-l"
              >
                {selected ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element -- preview of the selection */}
                    <img
                      src={selected.thumbnail}
                      alt=""
                      className="bg-surface-2 aspect-video w-full rounded-xl object-cover"
                    />
                    <p className="font-semibold">{selected.title}</p>
                    <dl className="text-muted grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
                      <dt>By</dt>
                      <dd className="text-foreground">{selected.creator ?? "Unknown"}</dd>
                      <dt>Licence</dt>
                      <dd className="text-foreground">{selected.licenseLabel}</dd>
                      <dt>From</dt>
                      <dd className="text-foreground capitalize">{selected.source}</dd>
                      {selected.width ? (
                        <>
                          <dt>Size</dt>
                          <dd className="text-foreground">
                            {selected.width} × {selected.height}
                          </dd>
                        </>
                      ) : null}
                    </dl>
                    <a
                      href={selected.landingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted hover:text-foreground inline-flex items-center gap-1 text-xs underline"
                    >
                      Check the original <ExternalLink aria-hidden className="size-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => use(selected)}
                      disabled={pending}
                      className="bg-accent text-accent-foreground mt-auto h-11 rounded-full text-sm font-semibold disabled:opacity-60"
                    >
                      {pending ? "Working…" : "Use as cover"}
                    </button>
                  </>
                ) : (
                  <p className="text-muted text-sm">
                    Select an image to see who made it and its licence. Double-click to use it
                    straight away.
                  </p>
                )}
                <p className="text-muted mt-2 text-[11px] leading-relaxed">
                  {NOTES[provider]} Check the original before publishing, especially photos of
                  people.
                </p>
              </aside>
            </div>
          </div>
        ) : null}
      </dialog>
    </div>
  );
}
