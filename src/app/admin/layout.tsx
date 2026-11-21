import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/(site)/login/actions";
import { AdminNav } from "@/components/admin/admin-nav";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { countHeldComments } from "@/lib/admin/comments";
import { countByStatus, requireStaff } from "@/lib/admin/queries";
import { isAdminRole, isEditorRole, roleLabels } from "@/lib/auth/roles";
import { countNewByTopic } from "@/lib/news/queries";
import { hasSupabaseEnv } from "@/lib/supabase/env";

export const metadata: Metadata = {
  title: { default: "Newsroom", template: "%s · Limepost Newsroom" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!hasSupabaseEnv()) {
    return (
      <main className="mx-auto max-w-xl px-4 py-20">
        <h1 className="font-display text-3xl font-bold">The newsroom needs Supabase</h1>
        <p className="text-muted mt-3">
          Add the Supabase URL and key to .env.local, then restart the dev server.
        </p>
      </main>
    );
  }

  const viewer = await requireStaff();
  const { role, displayName } = viewer.profile;
  const editor = isEditorRole(role);
  const [counts, news, heldComments] = await Promise.all([
    editor ? countByStatus() : null,
    countNewByTopic(),
    editor ? countHeldComments() : 0,
  ]);

  const items = [
    { href: "/admin", label: "Dashboard" },
    { href: "/admin/posts/new", label: "New post" },
    { href: "/admin/posts", label: editor ? "All posts" : "My posts" },
    ...(editor ? [{ href: "/admin/review", label: "Review queue", badge: counts?.in_review }] : []),
    ...(editor ? [{ href: "/admin/comments", label: "Comments", badge: heldComments }] : []),
    { href: "/admin/inbox", label: "News inbox", badge: news.total },
    ...(editor ? [{ href: "/admin/automation", label: "Automation" }] : []),
    ...(editor ? [{ href: "/admin/newsletter", label: "Newsletter" }] : []),
    ...(editor ? [{ href: "/admin/sources", label: "Sources" }] : []),
    ...(isAdminRole(role) ? [{ href: "/admin/users", label: "Users & roles" }] : []),
  ];

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:flex-row lg:overflow-hidden">
      <nav
        aria-label="Newsroom"
        className="border-border bg-surface relative flex w-full flex-col gap-6 border-b p-4 lg:w-64 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0 lg:p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <Logo className="text-xl" />
          <span className="border-border text-muted rounded-md border px-1.5 py-0.5 text-[11px] font-semibold">
            NEWSROOM
          </span>
        </div>
        <AdminNav items={items} />
        <div className="border-border mt-auto flex flex-col gap-3 border-t pt-4 text-sm">
          <p>
            <span className="font-semibold">{displayName}</span>
            <span className="text-muted block text-xs">{roleLabels[role]}</span>
          </p>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link
              href="/"
              className="border-border hover:bg-surface-2 flex h-11 items-center rounded-full border px-4"
            >
              View site
            </Link>
            <Link
              href="/account"
              className="border-border hover:bg-surface-2 flex h-11 items-center rounded-full border px-4"
            >
              Account
            </Link>
          </div>
          <form action={signOut}>
            <button className="text-muted hover:text-foreground hover:underline">Sign out</button>
          </form>
        </div>
      </nav>
      <main id="main" className="relative min-w-0 flex-1 p-4 sm:p-8 lg:overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
