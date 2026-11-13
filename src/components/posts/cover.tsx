import Image from "next/image";
import { topicColor } from "@/lib/categories";
import { skipImageOptimizer } from "@/lib/images";
import { cn } from "@/lib/utils";

type Props = {
  src: string | null;
  alt: string | null;
  categorySlug: string;
  className?: string;
  sizes: string;
  priority?: boolean;
  /** CSS object-position for the crop. Default keeps the upper-middle in frame. */
  focus?: string;
};

/** Post cover image, or a topic-tinted block when a post has no image yet. */
export function Cover({
  src,
  alt,
  categorySlug,
  className,
  sizes,
  priority,
  focus = "50% 30%",
}: Props) {
  return (
    <div
      className={cn("relative overflow-hidden rounded-[var(--radius-card)]", className)}
      style={{
        backgroundColor: `color-mix(in srgb, ${topicColor(categorySlug)} 18%, transparent)`,
      }}
    >
      {src ? (
        <Image
          src={src}
          alt={alt ?? ""}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={skipImageOptimizer}
          className="object-cover"
          style={{ objectPosition: focus }}
        />
      ) : null}
    </div>
  );
}
