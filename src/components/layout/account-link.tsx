"use client";

import { UserRound } from "lucide-react";
import Link from "next/link";
import { isStaffRole } from "@/lib/auth/roles";
import { useBrowserViewer } from "@/lib/auth/use-browser-viewer";
import { hasSupabaseEnv } from "@/lib/supabase/env";

/**
 * Checks the session in the browser so the header stays static and cacheable.
 * Signed out → "Sign in"; readers → their account; staff → the newsroom (and account from there).
 */
export function AccountLink() {
  const viewer = useBrowserViewer();
  if (!hasSupabaseEnv()) return null;
  if (viewer.status === "loading") return <span aria-hidden className="size-11" />;

  const staff = viewer.status === "signed-in" && isStaffRole(viewer.role);
  const { href, label } =
    viewer.status === "signed-out"
      ? { href: "/login", label: "Sign in" }
      : staff
        ? { href: "/admin", label: "Newsroom" }
        : { href: "/account", label: "Account" };

  return (
    <>
      <Link
        href={viewer.status === "signed-in" && staff ? "/account" : href}
        aria-label={viewer.status === "signed-out" ? "Sign in" : "Your account"}
        className="border-border hover:bg-surface-2 grid size-11 place-items-center rounded-full border transition-colors sm:hidden"
      >
        <UserRound aria-hidden className="size-[18px]" />
      </Link>
      <Link
        href={href}
        className="hidden h-11 items-center px-3 text-sm font-semibold hover:underline sm:flex"
      >
        {label}
      </Link>
    </>
  );
}
