import type { Metadata } from "next";
import Link from "next/link";
import { signOut } from "@/app/(site)/login/actions";

export const metadata: Metadata = {
  title: "Newsroom access",
  robots: { index: false, follow: false },
};

export default function NewsroomAccessPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-5 px-4 py-20 sm:px-6">
      <h1 className="font-display text-4xl font-bold tracking-tight">
        The newsroom is for our writers
      </h1>
      <p className="text-muted text-lg leading-relaxed">
        You&apos;re signed in, but your account doesn&apos;t have a writer role yet. If you write
        for Limepost, ask an editor to give your account access, then sign in again.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link
          href="/"
          className="bg-accent text-accent-foreground flex h-12 items-center rounded-full px-6 font-semibold"
        >
          Back to the site
        </Link>
        <form action={signOut}>
          <button className="border-border h-12 rounded-full border px-6 font-semibold">
            Sign out
          </button>
        </form>
      </div>
    </div>
  );
}
