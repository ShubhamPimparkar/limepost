"use client";

import {
  CalendarClock,
  ExternalLink,
  ImageIcon,
  Search,
  Send,
  SlidersHorizontal,
  Trash2,
  UploadCloud,
} from "lucide-react";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { deletePost, savePost, type SaveState } from "@/app/admin/actions";
import type { EditablePost } from "@/lib/admin/queries";
import { parseTags, slugify, slugifyWhileTyping } from "@/lib/admin/text";
import { uploadPostImage } from "@/lib/admin/upload";
import { availableIntents, type Intent } from "@/lib/admin/workflow";
import { isEditorRole, type Role } from "@/lib/auth/roles";
import { topicColor, topicHex } from "@/lib/categories";
import { formatDate } from "@/lib/format";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";
import type { ImageProvider } from "@/lib/images/openverse";
import { AiPanel, type AppliedDraft } from "./ai-panel";
import { ImageFinder } from "./image-finder";
import { PanelHeader, paneSection } from "./panel";
import { RichTextEditor } from "./rich-text-editor";
import { LengthMeter, SearchPreview, SocialPreview } from "./search-preview";
import { StatusBadge } from "./status-badge";

type Props = {
  /** Image libraries configured on the server, best first. */
  imageProviders: ImageProvider[];
  role: Role;
  categories: { slug: string; name: string }[];
  post: EditablePost | null;
  notice?: string;
};

const intentLabels: Record<Intent, string> = {
  save: "Save",
  submit: "Submit for review",
  publish: "Publish now",
  schedule: "Schedule",
  request_changes: "Request changes",
  unpublish: "Unpublish",
};

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition placeholder:text-muted focus:border-[var(--accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)] aria-[invalid=true]:border-[var(--topic-news)]";
const label = "text-sm font-semibold";

/** "2026-11-12T09:30" in the viewer's own time zone, for a datetime-local input. */
function toLocalInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function PostEditor({ role, categories, post, notice, imageProviders }: Props) {
  const [state, formAction, pending] = useActionState<SaveState, FormData>(savePost, null);
  const editor = isEditorRole(role);
  const status = post?.status ?? null;
  const intents = availableIntents(role, status);
  const locked = intents.length === 0;
  const isLive = status === "published" || status === "scheduled";

  const [title, setTitle] = useState(post?.title ?? "");
  const [slug, setSlug] = useState(post?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(post));
  const [category, setCategory] = useState(post?.categorySlug ?? categories[0]?.slug ?? "");
  const [excerpt, setExcerpt] = useState(post?.excerpt ?? "");
  const [seoTitle, setSeoTitle] = useState(post?.seoTitle ?? "");
  const [seoDescription, setSeoDescription] = useState(post?.seoDescription ?? "");
  const [html, setHtml] = useState(post?.contentHtml ?? "");
  const [json, setJson] = useState<unknown>(post?.contentJson ?? null);
  const [cover, setCover] = useState(post?.coverImage ?? "");
  const [coverAlt, setCoverAlt] = useState(post?.coverAlt ?? "");
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [coverCredit, setCoverCredit] = useState(post?.coverCredit ?? "");
  const [coverCreditUrl, setCoverCreditUrl] = useState(post?.coverCreditUrl ?? "");
  const [coverLicenseUrl, setCoverLicenseUrl] = useState(post?.coverLicenseUrl ?? "");
  const [scheduleLocal, setScheduleLocal] = useState(
    status === "scheduled" ? toLocalInput(post?.publishedAt ?? null) : "",
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [tags, setTags] = useState(post?.tags ?? "");
  const tagChips = useMemo(() => parseTags(tags), [tags]);
  const [aiAssisted, setAiAssisted] = useState(post?.sourceType === "ai_assisted");
  const [replaceBody, setReplaceBody] = useState<{ html: string; version: number } | undefined>(
    undefined,
  );

  const applyAiDraft = (d: AppliedDraft) => {
    if (d.headline) setTitle(d.headline);
    setExcerpt(d.standfirst);
    setSeoTitle(d.seoTitle);
    setSeoDescription(d.metaDescription);
    if (d.tags.length) setTags(d.tags.join(", "));
    setReplaceBody((prev) => ({ html: d.html, version: (prev?.version ?? 0) + 1 }));
    setAiAssisted(true);
  };

  const scheduledAtIso = useMemo(() => {
    const d = scheduleLocal ? new Date(scheduleLocal) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toISOString() : "";
  }, [scheduleLocal]);

  const effectiveSlug = slugTouched ? slug : slugify(title);
  const categoryName = categories.find((c) => c.slug === category)?.name ?? category;
  const host = siteConfig.url.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const shownTitle = seoTitle || title || "Your headline";
  const shownDescription =
    seoDescription ||
    excerpt ||
    "A short summary of the story. Write a meta description or standfirst to control this.";
  const errorField = state && !state.ok ? state.field : undefined;

  const statusLine =
    status === "published" && post?.publishedAt
      ? `Live since ${formatDate(post.publishedAt)}`
      : status === "scheduled" && post?.publishedAt
        ? `Goes live ${new Date(post.publishedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`
        : status === "in_review"
          ? "Waiting for an editor"
          : "Not published yet";

  const onCover = async (file: File | undefined) => {
    if (!file) return;
    setCoverError(null);
    setCoverBusy(true);
    try {
      setCover(await uploadPostImage(file));
      // Your own upload: clear any credit left from a free image.
      setCoverCredit("");
      setCoverCreditUrl("");
      setCoverLicenseUrl("");
    } catch (err) {
      setCoverError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setCoverBusy(false);
    }
  };

  return (
    // Desktop: fills the window — fixed top bar, then a writing pane and a settings pane that scroll independently.
    <div className="flex flex-col gap-6 lg:-m-8 lg:h-dvh lg:gap-0 lg:overflow-hidden">
      <header className="lg:border-border flex flex-wrap items-center justify-between gap-3 lg:border-b lg:px-8 lg:py-3">
        <div className="flex min-w-0 items-center gap-3">
          <Link href="/admin/posts" className="text-muted text-sm hover:underline">
            ← Posts
          </Link>
          <h1 className="font-display text-xl font-bold">{post ? "Edit post" : "New post"}</h1>
          {status ? <StatusBadge status={status} /> : null}
          {aiAssisted ? (
            <span className="rounded-full bg-[color-mix(in_srgb,var(--topic-gaming)_16%,transparent)] px-2.5 py-1 text-xs font-semibold text-[var(--topic-gaming)]">
              AI-assisted
            </span>
          ) : null}
        </div>
        <div className="flex items-center gap-3">
          <p
            role="status"
            aria-live="polite"
            className={cn("text-sm", state?.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
          >
            {pending ? "Saving…" : state?.message}
          </p>
          {post ? (
            <Link
              href={`/admin/posts/${post.id}/preview`}
              className="border-border hover:bg-surface-2 flex h-10 items-center rounded-xl border px-4 text-sm font-semibold"
            >
              Preview
            </Link>
          ) : null}
        </div>
      </header>

      <form
        action={formAction}
        className="flex flex-col gap-8 lg:min-h-0 lg:flex-1 lg:flex-row lg:gap-0"
      >
        <input type="hidden" name="id" value={post?.id ?? ""} />
        <input type="hidden" name="slug" value={slugify(effectiveSlug)} />
        <input type="hidden" name="contentHtml" value={html} />
        <input type="hidden" name="contentJson" value={json ? JSON.stringify(json) : ""} />
        <input type="hidden" name="coverImage" value={cover} />
        <input type="hidden" name="coverLicenseUrl" value={coverLicenseUrl} />
        <input type="hidden" name="scheduledAt" value={scheduledAtIso} />
        <input type="hidden" name="aiAssisted" value={aiAssisted ? "1" : ""} />

        {/* ================= Writing pane ================= */}
        <section aria-label="Story" className="relative min-w-0 lg:flex-1 lg:overflow-y-auto">
          <div className="mx-auto flex max-w-4xl flex-col gap-6 lg:px-10 lg:py-8">
            {notice ? (
              <p role="status" className="bg-surface-2 rounded-xl p-3 text-sm">
                {notice}
              </p>
            ) : null}
            {post?.reviewNote && status === "draft" ? (
              <div
                role="note"
                className="rounded-xl border border-[var(--topic-movies-tv)] p-4 text-sm"
              >
                <p className="font-semibold">Editor&apos;s note</p>
                <p className="text-muted mt-1 whitespace-pre-line">{post.reviewNote}</p>
              </div>
            ) : null}
            {post?.sourceUrl ? (
              <div
                role="note"
                className="border-border bg-surface flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-sm"
              >
                <span>
                  Based on a story from{" "}
                  <span className="font-semibold">{post.sourceName ?? "another outlet"}</span>. Add
                  your own reporting — the source is credited on the page automatically.
                </span>
                <a
                  href={post.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-accent-ink flex items-center gap-1.5 font-semibold hover:underline"
                >
                  Open original <ExternalLink aria-hidden className="size-4" />
                </a>
              </div>
            ) : null}
            {locked ? (
              <p role="note" className="bg-surface-2 rounded-xl p-3 text-sm">
                This post is live, so only editors can change it.
              </p>
            ) : null}

            <fieldset disabled={locked || pending} className="flex flex-col gap-5">
              <legend className="sr-only">Story</legend>
              <label htmlFor="title" className="sr-only">
                Headline
              </label>
              <textarea
                id="title"
                name="title"
                rows={2}
                value={title}
                onChange={(e) => setTitle(e.target.value.replace(/\n/g, " "))}
                placeholder="Headline"
                aria-invalid={errorField === "title"}
                className="font-display placeholder:text-muted w-full resize-none bg-transparent text-4xl leading-tight font-bold outline-none"
              />
              <div className="flex flex-col gap-2">
                <label htmlFor="excerpt" className={label}>
                  Standfirst
                </label>
                <textarea
                  id="excerpt"
                  name="excerpt"
                  rows={2}
                  maxLength={300}
                  value={excerpt}
                  onChange={(e) => setExcerpt(e.target.value)}
                  placeholder="One or two sentences under the headline. Left empty, we use the first lines of the story."
                  className={cn(field, "bg-surface text-base")}
                />
              </div>
              <RichTextEditor
                initialHtml={post?.contentHtml ?? ""}
                onChange={(h, j) => {
                  setHtml(h);
                  setJson(j);
                }}
                onUploadImage={uploadPostImage}
                invalid={errorField === "contentHtml"}
                replace={replaceBody}
              />
            </fieldset>

            {/* ---------- Search & social ---------- */}
            <fieldset
              disabled={locked || pending}
              className="border-border bg-surface flex flex-col gap-6 rounded-[var(--radius-card)] border p-6"
            >
              <legend className="sr-only">Search and social</legend>
              <PanelHeader
                icon={Search}
                tone="var(--topic-sports)"
                title="Search & social"
                description="How this story shows up in Google and when people share the link"
              />
              <div className="grid gap-8 xl:grid-cols-2">
                <div className="flex flex-col gap-4">
                  <p className="text-muted text-xs font-semibold tracking-widest uppercase">
                    Google result
                  </p>
                  <SearchPreview
                    siteName={siteConfig.name}
                    host={host}
                    path={[categoryName, effectiveSlug || "…"]}
                    title={`${shownTitle} | ${siteConfig.name}`}
                    description={shownDescription}
                    date={formatDate(post?.publishedAt ?? new Date().toISOString())}
                  />
                  <div className="flex flex-col gap-2">
                    <label htmlFor="seoTitle" className={label}>
                      SEO title
                    </label>
                    <input
                      id="seoTitle"
                      name="seoTitle"
                      value={seoTitle}
                      onChange={(e) => setSeoTitle(e.target.value)}
                      maxLength={70}
                      placeholder={title || "Defaults to the headline"}
                      aria-describedby="seoTitle-meter"
                      className={field}
                    />
                    <LengthMeter
                      id="seoTitle-meter"
                      length={seoTitle.length}
                      ideal={[30, 60]}
                      max={70}
                    />
                  </div>
                  <div className="flex flex-col gap-2">
                    <label htmlFor="seoDescription" className={label}>
                      Meta description
                    </label>
                    <textarea
                      id="seoDescription"
                      name="seoDescription"
                      rows={3}
                      value={seoDescription}
                      onChange={(e) => setSeoDescription(e.target.value)}
                      maxLength={160}
                      placeholder={excerpt || "Defaults to the standfirst"}
                      aria-describedby="seoDescription-meter"
                      className={field}
                    />
                    <LengthMeter
                      id="seoDescription-meter"
                      length={seoDescription.length}
                      ideal={[120, 155]}
                      max={160}
                    />
                  </div>
                </div>
                <div className="flex flex-col gap-4">
                  <p className="text-muted text-xs font-semibold tracking-widest uppercase">
                    Shared link · WhatsApp, X, LinkedIn
                  </p>
                  <SocialPreview
                    host={host}
                    title={title || "Your headline"}
                    description={shownDescription}
                    topic={categoryName}
                    topicHex={topicHex[category] ?? "#ffe14d"}
                  />
                  <p className="text-muted text-xs leading-relaxed">
                    The share image is generated automatically from the headline and topic colour.
                  </p>
                </div>
              </div>
            </fieldset>
          </div>
        </section>

        {/* ================= Settings pane ================= */}
        <aside
          aria-label="Post settings"
          className="border-border bg-surface relative flex min-w-0 flex-col overflow-hidden rounded-[var(--radius-card)] border lg:w-[360px] lg:shrink-0 lg:overflow-y-auto lg:rounded-none lg:border-0 lg:border-l"
        >
          {/* Publishing stays pinned while the rest of the pane scrolls. */}
          <section
            aria-labelledby="publishing-heading"
            className={cn(paneSection, "bg-surface lg:sticky lg:top-0 lg:z-10")}
          >
            <PanelHeader
              id="publishing-heading"
              icon={Send}
              tone="var(--accent-ink)"
              title="Publishing"
              description={statusLine}
            />

            {status === "published" && post ? (
              <a
                href={`/${post.categorySlug}/${post.slug}`}
                target="_blank"
                rel="noreferrer"
                className="text-accent-ink flex items-center gap-2 text-sm hover:underline"
              >
                <ExternalLink aria-hidden className="size-4" />
                <span className="truncate">View on site</span>
              </a>
            ) : null}

            {intents.includes("schedule") ? (
              <div className="flex flex-col gap-2">
                <label htmlFor="schedule" className={cn(label, "flex items-center gap-2")}>
                  <CalendarClock aria-hidden className="size-4 text-[var(--topic-tech)]" /> Publish
                  at (your time)
                </label>
                <input
                  id="schedule"
                  type="datetime-local"
                  value={scheduleLocal}
                  onChange={(e) => setScheduleLocal(e.target.value)}
                  className={field}
                />
              </div>
            ) : null}

            {intents.includes("request_changes") ? (
              <div className="flex flex-col gap-2">
                <label htmlFor="reviewNote" className={label}>
                  Note for the author
                </label>
                <textarea
                  id="reviewNote"
                  name="reviewNote"
                  rows={3}
                  maxLength={1000}
                  className={field}
                  placeholder="What should change before this can run?"
                />
              </div>
            ) : null}

            {intents.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {intents.map((intent) => {
                  const primary = intent === "publish" || (intent === "submit" && !editor);
                  const danger = intent === "unpublish" || intent === "request_changes";
                  const schedule = intent === "schedule";
                  return (
                    <button
                      key={intent}
                      type="submit"
                      name="intent"
                      value={intent}
                      disabled={pending || (schedule && !scheduledAtIso)}
                      title={schedule && !scheduledAtIso ? "Pick a date and time first" : undefined}
                      className={cn(
                        "h-10 rounded-xl border px-3 text-sm font-semibold transition disabled:opacity-40",
                        primary &&
                          "bg-accent text-accent-foreground col-span-2 h-11 border-transparent hover:brightness-95",
                        danger &&
                          "border-[color-mix(in_srgb,var(--topic-news)_45%,transparent)] text-[var(--topic-news)] hover:bg-[color-mix(in_srgb,var(--topic-news)_10%,transparent)]",
                        schedule &&
                          "border-[color-mix(in_srgb,var(--topic-tech)_45%,transparent)] text-[var(--topic-tech)] hover:bg-[color-mix(in_srgb,var(--topic-tech)_10%,transparent)]",
                        !primary && !danger && !schedule && "border-border hover:bg-surface-2",
                      )}
                    >
                      {intentLabels[intent]}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="text-muted text-sm">No actions available for this post.</p>
            )}
          </section>

          {!locked ? (
            <AiPanel
              source={{ name: post?.sourceName ?? null, url: post?.sourceUrl ?? null }}
              hasBody={html.replace(/<[^>]+>/g, "").trim().length > 0}
              onApply={applyAiDraft}
            />
          ) : null}

          {/* ---------- Details ---------- */}
          <fieldset disabled={locked || pending} className={paneSection}>
            <legend className="sr-only">Story details</legend>
            <PanelHeader
              icon={SlidersHorizontal}
              tone="var(--topic-tech)"
              title="Details"
              description="Topic, link and tags"
            />

            <div className="flex flex-col gap-2">
              <span id="topic-label" className={label}>
                Topic
              </span>
              <div
                role="radiogroup"
                aria-labelledby="topic-label"
                className="flex flex-wrap gap-1.5"
              >
                {categories.map((c) => {
                  const checked = c.slug === category;
                  const colour = topicColor(c.slug);
                  return (
                    <label
                      key={c.slug}
                      className="relative flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]"
                      style={
                        checked
                          ? {
                              backgroundColor: colour,
                              borderColor: colour,
                              color: "var(--background)",
                            }
                          : { borderColor: "var(--border)" }
                      }
                    >
                      <input
                        type="radio"
                        name="category"
                        value={c.slug}
                        checked={checked}
                        onChange={() => setCategory(c.slug)}
                        className="sr-only"
                      />
                      {checked ? null : (
                        <span
                          aria-hidden
                          className="size-2 rounded-full"
                          style={{ backgroundColor: colour }}
                        />
                      )}
                      {c.name}
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="slug-input" className={label}>
                URL
              </label>
              <div className="border-border bg-background flex items-center rounded-xl border focus-within:border-[var(--accent)] focus-within:ring-2 focus-within:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]">
                <span className="shrink-0 pl-3 text-sm" style={{ color: topicColor(category) }}>
                  /{category}/
                </span>
                <input
                  id="slug-input"
                  value={effectiveSlug}
                  onChange={(e) => {
                    setSlugTouched(true);
                    setSlug(slugifyWhileTyping(e.target.value));
                  }}
                  onBlur={() => setSlug(slugify(effectiveSlug))}
                  aria-invalid={errorField === "slug"}
                  aria-describedby="slug-help"
                  className="min-w-0 flex-1 bg-transparent py-3 pr-3 text-sm outline-none"
                />
              </div>
              <p id="slug-help" className="text-muted text-xs">
                {isLive
                  ? "Changing this keeps the old link working with a redirect."
                  : "Made from the headline until you edit it."}
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <label htmlFor="tags" className={label}>
                Tags
              </label>
              <input
                id="tags"
                name="tags"
                value={tags}
                onChange={(e) => setTags(e.target.value)}
                placeholder="Cricket, Explainer"
                aria-describedby="tags-help"
                className={field}
              />
              {tagChips.length > 0 ? (
                <ul aria-label="Tags preview" className="flex flex-wrap gap-1.5">
                  {tagChips.map((t) => (
                    <li
                      key={t.slug}
                      className="bg-surface-2 rounded-full px-2.5 py-1 text-xs font-medium"
                    >
                      #{t.name}
                    </li>
                  ))}
                </ul>
              ) : null}
              <p id="tags-help" className="text-muted text-xs">
                Separate with commas. Up to 10.
              </p>
            </div>

            {editor ? (
              <label className="relative flex cursor-pointer items-center justify-between gap-4">
                <span className="flex flex-col">
                  <span className="text-sm font-semibold">Feature on home page</span>
                  <span className="text-muted text-xs">Shown in the big hero slot</span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  name="featured"
                  defaultChecked={post?.featured ?? false}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className="bg-border-strong peer-checked:bg-accent after:bg-foreground peer-checked:after:bg-accent-foreground relative h-6 w-11 shrink-0 rounded-full transition peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--accent)] after:absolute after:top-1 after:left-1 after:size-4 after:rounded-full after:transition peer-checked:after:translate-x-5"
                />
              </label>
            ) : null}
          </fieldset>

          {/* ---------- Cover image ---------- */}
          <fieldset disabled={locked || pending} className={paneSection}>
            <legend className="sr-only">Cover image</legend>
            <PanelHeader
              icon={ImageIcon}
              tone="var(--topic-movies-tv)"
              title="Cover image"
              description="Cards and the top of the story"
            />
            {cover ? (
              <div className="border-border relative overflow-hidden rounded-xl border">
                {/* eslint-disable-next-line @next/next/no-img-element -- preview of an uploaded file */}
                <img src={cover} alt="" className="aspect-video w-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 flex justify-end gap-2 bg-linear-to-t from-black/70 to-transparent p-2 pt-8">
                  <label className="relative cursor-pointer rounded-full bg-white/90 px-3 py-1.5 text-xs font-semibold text-black hover:bg-white has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]">
                    {coverBusy ? "Uploading…" : "Replace"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                      className="sr-only"
                      onChange={(e) => void onCover(e.target.files?.[0])}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() => setCover("")}
                    className="rounded-full bg-black/60 px-3 py-1.5 text-xs font-semibold text-white hover:bg-black/80"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ) : (
              <label className="border-border-strong bg-background relative flex aspect-video cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed text-center transition hover:border-[var(--topic-movies-tv)] has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]">
                <UploadCloud aria-hidden className="size-6 text-[var(--topic-movies-tv)]" />
                <span className="text-sm font-semibold">
                  {coverBusy ? "Uploading…" : "Upload a cover image"}
                </span>
                <span className="text-muted text-xs">JPEG, PNG, WebP or AVIF · up to 5 MB</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
                  className="sr-only"
                  onChange={(e) => void onCover(e.target.files?.[0])}
                />
              </label>
            )}
            {coverError ? (
              <p role="alert" className="text-sm text-[var(--topic-news)]">
                {coverError}
              </p>
            ) : null}
            <div className="flex flex-col gap-2">
              <label htmlFor="coverAlt" className={label}>
                Alt text
              </label>
              <input
                id="coverAlt"
                name="coverAlt"
                value={coverAlt}
                onChange={(e) => setCoverAlt(e.target.value)}
                maxLength={200}
                placeholder="What the image shows"
                aria-invalid={errorField === "coverAlt"}
                className={field}
              />
            </div>
            <ImageFinder
              providers={imageProviders}
              disabled={locked || pending}
              context={{ title, excerpt, topic: categoryName }}
              onPick={(c) => {
                setCover(c.url);
                if (c.alt) setCoverAlt(c.alt);
                setCoverCredit(c.credit);
                setCoverCreditUrl(c.creditUrl);
                setCoverLicenseUrl(c.licenseUrl ?? "");
                setCoverError(null);
              }}
            />
            {cover ? (
              <div className="flex flex-col gap-2">
                <label htmlFor="coverCredit" className={label}>
                  Image credit
                </label>
                <input
                  id="coverCredit"
                  name="coverCredit"
                  value={coverCredit}
                  onChange={(e) => setCoverCredit(e.target.value)}
                  maxLength={300}
                  placeholder="Photo: Apple Newsroom"
                  className={field}
                />
                <label htmlFor="coverCreditUrl" className="sr-only">
                  Credit link
                </label>
                <input
                  id="coverCreditUrl"
                  name="coverCreditUrl"
                  type="url"
                  value={coverCreditUrl}
                  onChange={(e) => setCoverCreditUrl(e.target.value)}
                  placeholder="https://… (link to the original)"
                  className={field}
                />
                <p className="text-muted text-xs">Shown under the cover on the story.</p>
              </div>
            ) : null}
          </fieldset>

          {/* ---------- Danger zone ---------- */}
          {post && (editor || status === "draft") ? (
            <section aria-label="Delete post" className={paneSection}>
              {confirmDelete ? (
                <div className="flex flex-col gap-3">
                  <p className="text-sm">Delete this post for good? This can&apos;t be undone.</p>
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      form="delete-post"
                      className="text-background h-10 rounded-xl bg-[var(--topic-news)] px-4 text-sm font-semibold"
                    >
                      Yes, delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="border-border h-10 rounded-xl border px-4 text-sm"
                    >
                      Keep it
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="flex items-center gap-2 text-sm font-semibold text-[var(--topic-news)] hover:underline"
                >
                  <Trash2 aria-hidden className="size-4" /> Delete post
                </button>
              )}
            </section>
          ) : null}
        </aside>
      </form>

      {/* Separate form (forms can't nest); the delete button targets it with form="delete-post". */}
      {post ? (
        <form id="delete-post" action={deletePost} hidden>
          <input type="hidden" name="id" value={post.id} />
        </form>
      ) : null}
    </div>
  );
}
