import type { Metadata } from "next";
import { confirmAction } from "../actions";

export const metadata: Metadata = {
  title: "Confirm subscription",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string }> };

/** A button, not an automatic confirm: mail scanners open links, but they don't press buttons. */
export default async function ConfirmPage({ searchParams }: Props) {
  const { token = "" } = await searchParams;
  return (
    <div className="mx-auto flex max-w-md flex-col items-start gap-5 px-4 py-20 sm:px-6">
      <h1 className="font-display text-4xl font-bold tracking-tight">One last step</h1>
      <p className="text-muted">Confirm that you want to get the newsletter at this address.</p>
      <form action={confirmAction}>
        <input type="hidden" name="token" value={token} />
        <button className="bg-accent text-accent-foreground h-12 rounded-full px-7 font-semibold">
          Confirm subscription
        </button>
      </form>
    </div>
  );
}
