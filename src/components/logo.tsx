import Link from "next/link";
import { LogoMark } from "@/components/logo-mark";
import { siteConfig } from "@/lib/site";
import { cn } from "@/lib/utils";

/** Header / footer logo: the lemon mark plus the wordmark, switching colours with the theme. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      aria-label={`${siteConfig.name} home`}
      className={cn(
        "font-display inline-flex items-center gap-1.5 text-2xl font-bold tracking-tight",
        className,
      )}
    >
      <LogoMark variant="mono" className="size-[1.5em] shrink-0 dark:hidden" />
      <LogoMark variant="color" className="hidden size-[1.5em] shrink-0 dark:block" />
      <span className="lowercase">{siteConfig.name}</span>
    </Link>
  );
}
