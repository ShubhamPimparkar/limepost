import Image from "next/image";
import type { Author } from "@/lib/content";
import { skipImageOptimizer } from "@/lib/images";
import { cn } from "@/lib/utils";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

export function Avatar({
  author,
  size = 40,
  className,
}: {
  author: Author;
  size?: number;
  className?: string;
}) {
  const style = { width: size, height: size };
  if (author.avatarUrl) {
    return (
      <Image
        src={author.avatarUrl}
        alt=""
        width={size}
        height={size}
        unoptimized={skipImageOptimizer}
        className={cn("rounded-full object-cover", className)}
        style={style}
      />
    );
  }
  return (
    <span
      aria-hidden
      className={cn(
        "bg-surface-2 font-display text-muted grid shrink-0 place-items-center rounded-full text-sm font-semibold",
        className,
      )}
      style={style}
    >
      {initials(author.displayName)}
    </span>
  );
}
