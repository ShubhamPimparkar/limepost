import type { Metadata } from "next";
import Link from "next/link";
import { getSubscriber, newsletterReady } from "@/lib/newsletter/subscribers";
import { toggleSubscription } from "../actions";
import { PrefsForm } from "./prefs-form";

export const metadata: Metadata = {
  title: "Newsletter preferences",
  robots: { index: false, follow: false },
};

type Props = {
  searchParams: Promise<{
    token?: string;
    unsubscribe?: string;
    unsubscribed?: string;
    resubscribed?: string;
    welcome?: string;
  }>;
};

const card = "border-border bg-surface rounded-[var(--radius-card)] border p-6 sm:p-8";

export default async function ManagePage({ searchParams }: Props) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const sub = newsletterReady() ? await getSubscriber(token) : null;

  if (!sub) {
    return (
      <div className="mx-auto max-w-md px-4 py-20 sm:px-6">
        <h1 className="font-display text-3xl font-bold">Link not recognised</h1>
        <p className="text-muted mt-3">
          This link is invalid or has expired. Use the link in your latest email, or{" "}
          <Link href="/newsletter" className="underline">
            sign up again
          </Link>
          .
        </p>
      </div>
    );
  }

  const active = sub.status === "active";
  const notice = sp.welcome
    ? "You're subscribed. Welcome aboard! Fine-tune what you get below."
    : sp.unsubscribed
      ? "You've been unsubscribed. You won't get any more emails."
      : sp.resubscribed
        ? "Welcome back. You're subscribed again."
        : null;

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-14 sm:px-6">
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight">Newsletter</h1>
        <p className="text-muted mt-2">
          {sub.email} ·{" "}
          {active
            ? "Subscribed"
            : sub.status === "pending"
              ? "Waiting for confirmation"
              : "Unsubscribed"}
        </p>
      </div>

      {notice ? (
        <p role="status" className="bg-surface-2 rounded-xl p-4 text-sm font-semibold">
          {notice}
        </p>
      ) : null}

      {sp.unsubscribe && active ? (
        <section className={card}>
          <h2 className="font-display text-2xl font-bold">Unsubscribe?</h2>
          <p className="text-muted mt-2 mb-5">
            You&apos;ll stop getting the {sub.frequency} digest. You can also switch to fewer emails
            below.
          </p>
          <form action={toggleSubscription}>
            <input type="hidden" name="token" value={sub.token} />
            <input type="hidden" name="subscribed" value="0" />
            <button className="h-11 rounded-full bg-[var(--topic-news)] px-6 text-sm font-semibold text-white">
              Unsubscribe me
            </button>
          </form>
        </section>
      ) : null}

      {active || sub.status === "pending" ? (
        <section className={card}>
          <h2 className="font-display mb-5 text-2xl font-bold">What you get</h2>
          <PrefsForm token={sub.token} frequency={sub.frequency} topics={sub.topics} />
        </section>
      ) : null}

      <section className={card}>
        {active ? (
          sp.unsubscribe ? null : (
            <form
              action={toggleSubscription}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <p className="text-muted text-sm">Don&apos;t want these emails any more?</p>
              <input type="hidden" name="token" value={sub.token} />
              <input type="hidden" name="subscribed" value="0" />
              <button className="text-sm font-semibold text-[var(--topic-news)] hover:underline">
                Unsubscribe
              </button>
            </form>
          )
        ) : sub.status === "unsubscribed" ? (
          <form
            action={toggleSubscription}
            className="flex flex-wrap items-center justify-between gap-3"
          >
            <p className="text-muted text-sm">Changed your mind?</p>
            <input type="hidden" name="token" value={sub.token} />
            <input type="hidden" name="subscribed" value="1" />
            <button className="bg-accent text-accent-foreground h-11 rounded-full px-6 text-sm font-semibold">
              Subscribe again
            </button>
          </form>
        ) : (
          <p className="text-muted text-sm">
            Check your inbox for the confirmation email to start getting the newsletter.
          </p>
        )}
      </section>
    </div>
  );
}
