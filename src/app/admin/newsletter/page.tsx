import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { formatRelative } from "@/lib/format";
import { candidatePosts, pickFor } from "@/lib/newsletter/digest";
import { emailConfigured } from "@/lib/newsletter/resend";
import { digestEmail } from "@/lib/newsletter/templates";
import { absoluteUrl } from "@/lib/seo/url";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { TestSendForm } from "./test-form";

export const metadata = { title: "Newsletter" };

type Stat = {
  status: "pending" | "active" | "unsubscribed";
  frequency: "daily" | "weekly";
  total: number;
};
type Send = {
  id: string;
  kind: string;
  started_at: string;
  recipients: number;
  failed: number;
  post_count: number;
  note: string | null;
};

const card = "border-border bg-surface rounded-[var(--radius-card)] border p-5";

export default async function NewsletterAdminPage() {
  const viewer = await requireStaff("/admin/newsletter");
  if (!isEditorRole(viewer.profile.role)) redirect("/admin");
  const supabase = await createClient();

  const [stats, sends, posts] = await Promise.all([
    supabase.rpc("newsletter_stats"),
    supabase
      .from("newsletter_sends")
      .select("*")
      .order("started_at", { ascending: false })
      .limit(10),
    candidatePosts("weekly").catch(() => []),
  ]);
  const rows = (stats.data ?? []) as Stat[];
  const sum = (f: (s: Stat) => boolean) => rows.filter(f).reduce((n, s) => n + Number(s.total), 0);
  const tiles = [
    { label: "Subscribers", value: sum((s) => s.status === "active") },
    { label: "Weekly", value: sum((s) => s.status === "active" && s.frequency === "weekly") },
    { label: "Daily", value: sum((s) => s.status === "active" && s.frequency === "daily") },
    { label: "Awaiting confirmation", value: sum((s) => s.status === "pending") },
    { label: "Unsubscribed", value: sum((s) => s.status === "unsubscribed") },
  ];

  const setup = [
    !createAdminClient() && "SUPABASE_SERVICE_ROLE_KEY",
    !emailConfigured() && "RESEND_API_KEY",
    !process.env.CRON_SECRET && "CRON_SECRET",
  ].filter(Boolean);

  const preview = digestEmail({
    kind: "weekly",
    posts: pickFor(posts, [], 8),
    manageUrl: absoluteUrl("/newsletter"),
    unsubscribeUrl: absoluteUrl("/newsletter"),
  });

  return (
    <div className="flex flex-col gap-8">
      <div>
        <h1 className="font-display text-3xl font-bold">Newsletter</h1>
        <p className="text-muted mt-1 text-sm">
          Daily digest every morning at 7:00, weekly digest on Sundays. Readers sign up at{" "}
          <Link href="/newsletter" className="underline" target="_blank">
            /newsletter
          </Link>
          , the home page and under every article.
        </p>
      </div>

      {setup.length > 0 ? (
        <p role="alert" className="rounded-xl border border-[var(--topic-movies-tv)] p-4 text-sm">
          Sending is off until these are set in <code>.env.local</code> (and on Vercel):{" "}
          {setup.join(", ")}. See the README.
        </p>
      ) : null}

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(160px,1fr))] gap-4">
        {tiles.map((t) => (
          <li key={t.label} className={`${card} flex flex-col gap-1.5`}>
            <span className="text-muted text-sm">{t.label}</span>
            <span className="font-display text-4xl font-bold">{t.value}</span>
          </li>
        ))}
      </ul>

      <section className={card}>
        <h2 className="font-display mb-3 text-xl font-semibold">Test</h2>
        <TestSendForm />
      </section>

      <section className={card}>
        <h2 className="font-display mb-3 text-xl font-semibold">Recent sends</h2>
        {((sends.data ?? []) as Send[]).length === 0 ? (
          <p className="text-muted text-sm">Nothing sent yet.</p>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="text-muted text-left text-xs uppercase">
                <th className="py-2 font-semibold">When</th>
                <th className="py-2 font-semibold">Kind</th>
                <th className="py-2 text-right font-semibold">Stories</th>
                <th className="py-2 text-right font-semibold">Sent</th>
                <th className="py-2 text-right font-semibold">Failed</th>
              </tr>
            </thead>
            <tbody>
              {((sends.data ?? []) as Send[]).map((s) => (
                <tr key={s.id} className="border-border border-t" title={s.note ?? undefined}>
                  <td className="py-2.5">{formatRelative(s.started_at)}</td>
                  <td className="py-2.5 capitalize">{s.kind}</td>
                  <td className="py-2.5 text-right tabular-nums">{s.post_count}</td>
                  <td className="py-2.5 text-right tabular-nums">{s.recipients}</td>
                  <td className="py-2.5 text-right tabular-nums">{s.failed || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      <section className={card}>
        <h2 className="font-display mb-1 text-xl font-semibold">This week&apos;s digest</h2>
        <p className="text-muted mb-4 text-sm">Subject: {preview.subject}</p>
        <iframe
          title="Weekly digest preview"
          srcDoc={preview.html}
          sandbox=""
          className="h-[720px] w-full rounded-xl border-0 bg-white"
        />
      </section>
    </div>
  );
}
