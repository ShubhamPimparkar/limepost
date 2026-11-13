import Link from "next/link";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn(
        "font-display inline-flex items-center gap-2 text-2xl font-bold tracking-tight",
        className,
      )}
    >
      <span aria-hidden className="bg-accent size-3.5 rounded-[4px]" />
      {siteConfig.name}
    </Link>
  );
}
