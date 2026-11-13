import Link from "next/link";
import { getCategory, topicColor } from "@/lib/categories";
import { cn } from "@/lib/utils";

/** Small uppercase topic label, coloured by topic. */
export function CategoryLabel({ slug, className }: { slug: string; className?: string }) {
  const category = getCategory(slug);
  return (
    <span
      className={cn("text-xs font-semibold tracking-wide uppercase", className)}
      style={{ color: topicColor(slug) }}
    >
      {category?.name ?? slug}
    </span>
  );
}

/** Rounded, tinted topic chip that links to the topic page. */
export function CategoryChip({ slug, label }: { slug: string; label?: string }) {
  const category = getCategory(slug);
  const color = topicColor(slug);
  return (
    <Link
      href={`/${slug}`}
      className="inline-flex w-fit items-center rounded-full px-3 py-1.5 text-sm font-semibold"
      style={{ color, backgroundColor: `color-mix(in srgb, ${color} 15%, transparent)` }}
    >
      {label ?? category?.name ?? slug}
    </Link>
  );
}
