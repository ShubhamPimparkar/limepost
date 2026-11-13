"use client";

import { useActionState, useState } from "react";
import { cn } from "@/lib/utils";
import { deleteAccount, updateProfile, type FormState } from "./actions";

const field =
  "border-border bg-background focus:border-border-strong w-full rounded-xl border px-4 outline-none";

function Status({ state }: { state: FormState }) {
  return (
    <p
      role="status"
      aria-live="polite"
      className={cn("text-sm", state?.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
    >
      {state?.message}
    </p>
  );
}

export function ProfileForm({
  displayName,
  username,
  bio,
}: {
  displayName: string;
  username: string;
  bio: string | null;
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateProfile, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Display name
          <input
            name="displayName"
            defaultValue={displayName}
            required
            maxLength={60}
            className={cn(field, "h-12 font-normal")}
          />
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-semibold">
          Username
          <input
            name="username"
            defaultValue={username}
            required
            pattern="[a-z0-9_]{3,30}"
            maxLength={30}
            autoCapitalize="none"
            className={cn(field, "h-12 font-normal")}
          />
        </label>
      </div>
      <label className="flex flex-col gap-1.5 text-sm font-semibold">
        Bio <span className="text-muted font-normal">Optional, shown if you write for us.</span>
        <textarea
          name="bio"
          defaultValue={bio ?? ""}
          rows={3}
          maxLength={280}
          className={cn(field, "py-3 font-normal")}
        />
      </label>
      <div className="flex items-center gap-4">
        <button
          disabled={pending}
          className="bg-accent text-accent-foreground h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save profile"}
        </button>
        <Status state={state} />
      </div>
    </form>
  );
}

export function DeleteAccountForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(deleteAccount, null);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="h-11 rounded-full border border-[var(--topic-news)] px-5 text-sm font-semibold text-[var(--topic-news)]"
      >
        Delete my account
      </button>
    );
  }
  return (
    <form action={action} className="flex flex-col gap-3">
      <p className="text-sm">
        This permanently deletes your account, your comments and your saved stories. It can&apos;t
        be undone. Type <strong>DELETE</strong> to confirm.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <label htmlFor="confirm-delete" className="sr-only">
          Type DELETE to confirm
        </label>
        <input
          id="confirm-delete"
          name="confirm"
          autoComplete="off"
          className={cn(field, "h-11 w-40")}
        />
        <button
          disabled={pending}
          className="h-11 rounded-full bg-[var(--topic-news)] px-5 text-sm font-semibold text-white disabled:opacity-60"
        >
          {pending ? "Deleting…" : "Delete forever"}
        </button>
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="text-muted text-sm hover:underline"
        >
          Cancel
        </button>
      </div>
      <Status state={state} />
    </form>
  );
}
