import Link from "next/link";
import { cn } from "@/lib/utils";

/** Crawlable numbered pagination: page 1 is `basePath`, others are `basePath/page/n`. */
export function Pagination({
  page,
  totalPages,
  basePath,
}: {
  page: number;
  totalPages: number;
  basePath: string;
}) {
  if (totalPages <= 1) return null;

  const href = (n: number) => (n === 1 ? basePath : `${basePath}/page/${n}`);
  const start = Math.max(1, Math.min(page - 2, totalPages - 4));
  const pages = Array.from({ length: Math.min(5, totalPages) }, (_, i) => start + i);
  const item =
    "grid h-11 min-w-11 place-items-center rounded-xl border border-border px-3 font-medium";

  return (
    <nav aria-label="Pagination" className="mt-10 flex flex-wrap justify-center gap-2">
      {page > 1 ? (
        <Link href={href(page - 1)} rel="prev" className={item}>
          Previous
        </Link>
      ) : null}
      {pages.map((n) => (
        <Link
          key={n}
          href={href(n)}
          aria-current={n === page ? "page" : undefined}
          className={cn(item, n === page && "border-foreground bg-foreground text-background")}
        >
          {n}
        </Link>
      ))}
      {page < totalPages ? (
        <Link href={href(page + 1)} rel="next" className={item}>
          Next
        </Link>
      ) : null}
    </nav>
  );
}
