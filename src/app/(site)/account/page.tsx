import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/(site)/login/actions";
import { PostRow } from "@/components/posts/post-card";
import { isStaffRole, roleLabels } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { SUMMARY_COLUMNS, toSummary, type SummaryRow } from "@/lib/content/supabase";
import { formatRelative } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { removeSaved } from "./actions";
import { DeleteAccountForm, ProfileForm } from "./forms";

export const metadata: Metadata = {
  title: "Your account",
  robots: { index: false, follow: false },
};

type CommentRow = {
  id: string;
  body: string;
  status: "published" | "pending" | "hidden";
  created_at: string;
  posts: { slug: string; title: string; categories: { slug: string } } | null;
};

const statusText: Record<CommentRow["status"], string | null> = {
  published: null,
  pending: "Waiting for review",
  hidden: "Hidden by a moderator",
};

const card = "border-border bg-surface rounded-[var(--radius-card)] border p-5 sm:p-6";

export default async function AccountPage() {
  const viewer = await getViewer();
  if (!viewer?.profile) redirect("/login?next=/account");
  const { profile } = viewer;
  const supabase = await createClient();

  const [saved, comments, bio] = await Promise.all([
    supabase
      .from("bookmarks")
      .select(`created_at, posts!bookmarks_post_id_fkey!inner(${SUMMARY_COLUMNS})`)
      .order("created_at", { ascending: false })
      .limit(50),
    supabase
      .from("comments")
      .select(
        "id, body, status, created_at, posts!comments_post_id_fkey!inner(slug, title, categories!inner(slug))",
      )
      .eq("author_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20),
    supabase.from("profiles").select("bio").eq("id", profile.id).maybeSingle(),
  ]);

  const savedPosts = ((saved.data ?? []) as unknown as { posts: SummaryRow }[]).map((r) =>
    toSummary(r.posts),
  );
  const myComments = (comments.data ?? []) as unknown as CommentRow[];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 sm:px-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-muted text-sm">{viewer.email}</p>
          <h1 className="font-display mt-1 text-4xl font-bold tracking-tight">
            {profile.displayName}
          </h1>
          <p className="text-muted mt-1 text-sm">
            @{profile.username} · {roleLabels[profile.role]}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {isStaffRole(profile.role) ? (
            <Link
              href="/admin"
              className="border-border hover:bg-surface-2 flex h-11 items-center rounded-full border px-5 text-sm font-semibold"
            >
              Newsroom
            </Link>
          ) : null}
          <form action={signOut}>
            <button className="border-border hover:bg-surface-2 h-11 rounded-full border px-5 text-sm font-semibold">
              Sign out
            </button>
          </form>
        </div>
      </header>

      <nav aria-label="Account sections" className="-mx-4 flex gap-2 overflow-x-auto px-4 text-sm">
        {[
          ["#saved", `Saved (${savedPosts.length})`],
          ["#comments", "Comments"],
          ["#profile", "Profile"],
          ["#danger", "Account"],
        ].map(([href, label]) => (
          <a
            key={href}
            href={href}
            className="bg-surface-2 flex h-9 shrink-0 items-center rounded-full px-3.5 font-medium"
          >
            {label}
          </a>
        ))}
      </nav>

      <section id="saved" aria-labelledby="saved-heading" className={`${card} scroll-mt-28`}>
        <h2 id="saved-heading" className="font-display text-2xl font-bold">
          Saved stories
        </h2>
        {savedPosts.length === 0 ? (
          <p className="text-muted mt-3 text-sm">
            Nothing saved yet. Tap <strong>Save</strong> on any story to read it later.
          </p>
        ) : (
          <ul className="mt-2">
            {savedPosts.map((post) => (
              <li key={post.id} className="flex items-center gap-3">
                <div className="min-w-0 flex-1">
                  <PostRow post={post} />
                </div>
                <form action={removeSaved}>
                  <input type="hidden" name="postId" value={post.id} />
                  <button className="text-muted hover:text-foreground h-11 px-2 text-sm hover:underline">
                    Remove
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="comments" aria-labelledby="comments-heading" className={`${card} scroll-mt-28`}>
        <h2 id="comments-heading" className="font-display text-2xl font-bold">
          Your comments
        </h2>
        {myComments.length === 0 ? (
          <p className="text-muted mt-3 text-sm">You haven&apos;t commented yet.</p>
        ) : (
          <ul className="mt-4 flex flex-col">
            {myComments.map((c) => (
              <li key={c.id} className="border-border border-t py-4 first:border-t-0 first:pt-0">
                <p className="text-muted text-xs">
                  {formatRelative(c.created_at)} on{" "}
                  {c.posts ? (
                    <Link
                      href={`/${c.posts.categories.slug}/${c.posts.slug}#comments`}
                      className="text-foreground font-semibold hover:underline"
                    >
                      {c.posts.title}
                    </Link>
                  ) : (
                    "a removed story"
                  )}
                  {statusText[c.status] ? <> · {statusText[c.status]}</> : null}
                </p>
                <p className="mt-1.5 line-clamp-3 leading-relaxed whitespace-pre-line">{c.body}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section id="profile" aria-labelledby="profile-heading" className={`${card} scroll-mt-28`}>
        <h2 id="profile-heading" className="font-display mb-4 text-2xl font-bold">
          Profile
        </h2>
        <ProfileForm
          displayName={profile.displayName}
          username={profile.username}
          bio={(bio.data as { bio: string | null } | null)?.bio ?? null}
        />
      </section>

      <section id="danger" aria-labelledby="danger-heading" className={`${card} scroll-mt-28`}>
        <h2 id="danger-heading" className="font-display text-2xl font-bold">
          Delete account
        </h2>
        <p className="text-muted mt-2 mb-4 text-sm">
          {isStaffRole(profile.role)
            ? "Newsroom accounts own published stories, so an admin removes them. Ask an admin."
            : "Remove your account and everything tied to it."}
        </p>
        {isStaffRole(profile.role) ? null : <DeleteAccountForm />}
      </section>
    </div>
  );
}
