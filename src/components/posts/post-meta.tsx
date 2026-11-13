import { formatDate } from "@/lib/format";
import type { PostSummary } from "@/lib/content";
import { cn } from "@/lib/utils";

/** "Aarav Mehta · 11 Nov 2026 · 3 min read" */
export function PostMeta({
  post,
  showAuthor = true,
  className,
}: {
  post: PostSummary;
  showAuthor?: boolean;
  className?: string;
}) {
  return (
    <p className={cn("text-muted text-sm", className)}>
      {showAuthor ? <>{post.author.displayName} · </> : null}
      <time dateTime={post.publishedAt}>{formatDate(post.publishedAt)}</time> · {post.readingTime}{" "}
      min read
    </p>
  );
}
