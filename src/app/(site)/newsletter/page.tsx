import type { Metadata } from "next";
import { SignupForm } from "@/components/newsletter/signup-form";
import { siteConfig } from "@/lib/site";

export const metadata: Metadata = {
  title: "Newsletter",
  description: `The best of ${siteConfig.name} in your inbox: a weekly round-up every Sunday, or a short daily briefing. Pick your topics.`,
  alternates: { canonical: "/newsletter" },
};

export default function NewsletterPage() {
  return (
    <div className="mx-auto grid max-w-5xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-[1fr_1.2fr]">
      <div>
        <p className="text-accent-ink text-sm font-semibold tracking-widest uppercase">
          Newsletter
        </p>
        <h1 className="font-display mt-3 text-4xl leading-tight font-bold tracking-tight sm:text-5xl">
          The stories worth your time, in one email.
        </h1>
        <ul className="text-muted mt-6 flex flex-col gap-3 leading-relaxed">
          <li>
            <strong className="text-foreground">Weekly</strong>: the most-read stories of the week,
            every Sunday morning.
          </li>
          <li>
            <strong className="text-foreground">Daily</strong>: a short briefing every morning.
          </li>
          <li>Only the topics you pick. Free, no spam, unsubscribe in one tap.</li>
        </ul>
      </div>
      <div className="border-border bg-surface rounded-[var(--radius-card)] border p-6 sm:p-8">
        <SignupForm variant="full" />
      </div>
    </div>
  );
}
