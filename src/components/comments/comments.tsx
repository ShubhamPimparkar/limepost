"use client";

import { MessageSquare } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/posts/avatar";
import { isEditorRole } from "@/lib/auth/roles";
import { useBrowserViewer } from "@/lib/auth/use-browser-viewer";
import { formatRelative } from "@/lib/format";
import { loadSupabase } from "@/lib/supabase/lazy";
import { cn } from "@/lib/utils";

const MAX = 2000;
const COLUMNS =
  "id, parent_id, body, status, held_reason, created_at, author_id, profiles!comments_author_id_fkey(username, display_name)";

type Row = {
  id: string;
  parent_id: string | null;
  body: string;
  status: "published" | "pending" | "hidden";
  held_reason: string | null;
  created_at: string;
  author_id: string;
  profiles: { username: string; display_name: string } | null;
};

const REASONS = [
  { value: "spam", label: "Spam" },
  { value: "abuse", label: "Abusive" },
  { value: "off_topic", label: "Off topic" },
  { value: "other", label: "Something else" },
] as const;

/** Database errors carry a "code: message" prefix for the ones readers should see. */
function friendly(message: string | undefined): string {
  if (!message) return "Something went wrong. Please try again.";
  const known = /^(?:rate_limit|duplicate|staff): (.+)$/.exec(message);
  if (known?.[1]) return known[1];
  if (/not open for comments|reply to a visible comment|Sign in/.test(message)) return message;
  return "Something went wrong. Please try again.";
}

/**
 * Comments load in the browser, after the article, so the article page itself stays cached.
 * The database decides authorship, holds and limits (see the reader_features migration).
 */
export function Comments({ postId, path }: { postId: string; path: string }) {
  const viewer = useBrowserViewer();
  const ref = useRef<HTMLElement>(null);
  const [visible, setVisible] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Only fetch once the reader scrolls near the comments.
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin: "800px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const viewerKey = viewer.status === "signed-in" ? viewer.profileId : viewer.status;
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!visible || viewerKey === "loading") return;
    let active = true;
    void loadSupabase()
      .then((supabase) =>
        supabase
          .from("comments")
          .select(COLUMNS)
          .eq("post_id", postId)
          .neq("status", "hidden")
          .order("created_at", { ascending: true })
          .limit(500),
      )
      .then(({ data, error }) => {
        if (!active) return;
        setLoadError(Boolean(error));
        if (!error) setRows(data as unknown as Row[]);
      });
    return () => {
      active = false;
    };
  }, [visible, viewerKey, postId, attempt]);

  const me = viewer.status === "signed-in" ? viewer : null;
  const editor = isEditorRole(me?.role);

  const add = (row: Row) => setRows((prev) => [...(prev ?? []), row]);
  const remove = (id: string) =>
    setRows((prev) => (prev ?? []).filter((r) => r.id !== id && r.parent_id !== id));

  const all = rows ?? [];
  const topLevel = all.filter((r) => !r.parent_id).reverse(); // newest threads first
  const repliesTo = (id: string) => all.filter((r) => r.parent_id === id);
  const count = all.filter((r) => r.status === "published").length;

  return (
    <section
      ref={ref}
      id="comments"
      aria-labelledby="comments-heading"
      className="border-border mt-12 scroll-mt-28 border-t pt-10"
    >
      <h2
        id="comments-heading"
        className="font-display flex items-center gap-2.5 text-2xl font-bold"
      >
        <MessageSquare aria-hidden className="size-6" />
        Comments
        {rows && count > 0 ? <span className="text-muted font-medium">({count})</span> : null}
      </h2>

      <div className="mt-6">
        {viewer.status === "loading" ? (
          <div className="bg-surface h-28 animate-pulse rounded-[var(--radius-card)]" />
        ) : me ? (
          <Composer postId={postId} parentId={null} onPosted={add} />
        ) : (
          <p className="border-border bg-surface flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-card)] border p-5 text-sm">
            <span className="text-muted">Join the conversation. Sign in to comment.</span>
            <Link
              href={`/login?next=${encodeURIComponent(`${path}#comments`)}`}
              className="bg-accent text-accent-foreground flex h-11 items-center rounded-full px-5 font-semibold"
            >
              Sign in
            </Link>
          </p>
        )}
      </div>

      {loadError ? (
        <p className="text-muted mt-6 text-sm">
          Comments couldn&apos;t load.{" "}
          <button type="button" onClick={() => setAttempt((n) => n + 1)} className="underline">
            Try again
          </button>
        </p>
      ) : rows === null ? (
        visible ? (
          <p className="text-muted mt-6 text-sm">Loading comments…</p>
        ) : null
      ) : topLevel.length === 0 ? (
        <p className="text-muted mt-6 text-sm">No comments yet. Start the conversation.</p>
      ) : (
        <ol className="mt-8 flex flex-col gap-7">
          {topLevel.map((c) => (
            <li key={c.id}>
              <CommentItem
                comment={c}
                postId={postId}
                myProfileId={me?.profileId ?? null}
                editor={editor}
                onReplied={add}
                onRemoved={remove}
              />
              {repliesTo(c.id).length > 0 ? (
                <ol className="border-border mt-5 ml-5 flex flex-col gap-5 border-l pl-5">
                  {repliesTo(c.id).map((r) => (
                    <li key={r.id}>
                      <CommentItem
                        comment={r}
                        postId={postId}
                        myProfileId={me?.profileId ?? null}
                        editor={editor}
                        onReplied={add}
                        onRemoved={remove}
                      />
                    </li>
                  ))}
                </ol>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function Composer({
  postId,
  parentId,
  onPosted,
  onCancel,
  autoFocus,
}: {
  postId: string;
  parentId: string | null;
  onPosted: (row: Row) => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}) {
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const id = `comment-${parentId ?? "new"}`;
  const trimmed = body.trim();

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy || trimmed.length < 2) return;
    setBusy(true);
    setMessage(null);
    const { data, error } = await (
      await loadSupabase()
    )
      .from("comments")
      .insert({ post_id: postId, parent_id: parentId, body: trimmed })
      .select(COLUMNS)
      .single();
    setBusy(false);
    if (error || !data) {
      setMessage({ ok: false, text: friendly(error?.message) });
      return;
    }
    const row = data as unknown as Row;
    setBody("");
    onPosted(row);
    if (row.status === "pending") {
      setMessage({
        ok: true,
        text: "Thanks! Your comment will appear once a moderator approves it.",
      });
    } else {
      onCancel?.();
    }
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-2">
      <label htmlFor={id} className="sr-only">
        {parentId ? "Your reply" : "Your comment"}
      </label>
      <textarea
        id={id}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={MAX}
        rows={parentId ? 3 : 4}
        autoFocus={autoFocus}
        placeholder={parentId ? "Write a reply…" : "What do you think?"}
        className="border-border bg-background focus:border-border-strong w-full resize-y rounded-xl border p-4 leading-relaxed outline-none"
      />
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="submit"
          disabled={busy || trimmed.length < 2}
          className="bg-accent text-accent-foreground h-11 rounded-full px-5 text-sm font-semibold disabled:opacity-50"
        >
          {busy ? "Posting…" : parentId ? "Reply" : "Post comment"}
        </button>
        {onCancel ? (
          <button
            type="button"
            onClick={onCancel}
            className="text-muted h-11 px-2 text-sm hover:underline"
          >
            Cancel
          </button>
        ) : null}
        <span
          className={cn("text-muted ml-auto text-xs", body.length > MAX - 100 && "text-foreground")}
        >
          {body.length}/{MAX}
        </span>
      </div>
      {message ? (
        <p
          role="status"
          className={cn("text-sm", message.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
        >
          {message.text}
        </p>
      ) : null}
    </form>
  );
}

function CommentItem({
  comment,
  postId,
  myProfileId,
  editor,
  onReplied,
  onRemoved,
}: {
  comment: Row;
  postId: string;
  myProfileId: string | null;
  editor: boolean;
  onReplied: (row: Row) => void;
  onRemoved: (id: string) => void;
}) {
  const [replying, setReplying] = useState(false);
  const [mode, setMode] = useState<"idle" | "confirm-delete" | "report" | "reported">("idle");
  const [error, setError] = useState<string | null>(null);
  const mine = myProfileId === comment.author_id;
  const name = comment.profiles?.display_name ?? "Reader";
  const pending = comment.status === "pending";

  const destroy = async () => {
    const { error } = await (await loadSupabase()).from("comments").delete().eq("id", comment.id);
    if (error) return setError(friendly(error.message));
    onRemoved(comment.id);
  };
  const hide = async () => {
    const { error } = await (
      await loadSupabase()
    )
      .from("comments")
      .update({ status: "hidden", held_reason: "moderator" })
      .eq("id", comment.id);
    if (error) return setError(friendly(error.message));
    onRemoved(comment.id);
  };
  const report = async (reason: string) => {
    const { error } = await (
      await loadSupabase()
    )
      .from("comment_reports")
      .insert({ comment_id: comment.id, reason });
    if (error && error.code !== "23505") return setError(friendly(error.message));
    setMode("reported");
  };

  const action = "text-muted hover:text-foreground min-h-9 text-sm font-medium hover:underline";

  return (
    <article className={cn("flex gap-3.5", pending && "opacity-75")}>
      <Avatar
        author={{
          username: comment.profiles?.username ?? "",
          displayName: name,
          bio: null,
          avatarUrl: null,
        }}
        size={36}
      />
      <div className="min-w-0 flex-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="font-semibold">{name}</span>
          <time dateTime={comment.created_at} className="text-muted text-xs">
            {formatRelative(comment.created_at)}
          </time>
          {pending ? (
            <span className="rounded-full bg-[color-mix(in_srgb,var(--topic-movies-tv)_15%,transparent)] px-2 py-0.5 text-xs font-semibold text-[var(--topic-movies-tv)]">
              Waiting for review
            </span>
          ) : null}
        </p>
        <p className="mt-1.5 leading-relaxed break-words whitespace-pre-line">{comment.body}</p>

        {myProfileId ? (
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4">
            {!pending ? (
              <button type="button" className={action} onClick={() => setReplying((v) => !v)}>
                Reply
              </button>
            ) : null}
            {mine || editor ? (
              mode === "confirm-delete" ? (
                <span className="flex items-center gap-3 text-sm">
                  Delete this comment?
                  <button
                    type="button"
                    className="font-semibold text-[var(--topic-news)] hover:underline"
                    onClick={destroy}
                  >
                    Delete
                  </button>
                  <button type="button" className={action} onClick={() => setMode("idle")}>
                    Keep
                  </button>
                </span>
              ) : (
                <button type="button" className={action} onClick={() => setMode("confirm-delete")}>
                  Delete
                </button>
              )
            ) : null}
            {editor && !mine ? (
              <button type="button" className={action} onClick={hide}>
                Hide
              </button>
            ) : null}
            {!mine && !pending ? (
              mode === "reported" ? (
                <span className="text-muted text-sm">Reported. Thanks.</span>
              ) : mode === "report" ? (
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  <span className="text-muted">Report as:</span>
                  {REASONS.map((r) => (
                    <button
                      key={r.value}
                      type="button"
                      onClick={() => void report(r.value)}
                      className="border-border hover:bg-surface-2 h-9 rounded-full border px-3"
                    >
                      {r.label}
                    </button>
                  ))}
                  <button type="button" className={action} onClick={() => setMode("idle")}>
                    Cancel
                  </button>
                </span>
              ) : (
                <button type="button" className={action} onClick={() => setMode("report")}>
                  Report
                </button>
              )
            ) : null}
          </div>
        ) : null}

        {error ? <p className="mt-1 text-sm text-[var(--topic-news)]">{error}</p> : null}

        {replying ? (
          <div className="mt-3">
            <Composer
              postId={postId}
              parentId={comment.parent_id ?? comment.id}
              autoFocus
              onPosted={onReplied}
              onCancel={() => setReplying(false)}
            />
          </div>
        ) : null}
      </div>
    </article>
  );
}
