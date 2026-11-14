import Image from "next/image";
import { LogoMark } from "@/components/logo-mark";
import { getCategory, topicColor } from "@/lib/categories";
import { mustHotlink, skipImageOptimizer } from "@/lib/images";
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

/** Post cover image, or a branded topic cover (lemon mark + topic name) when a post has none. */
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
      className={cn("@container relative overflow-hidden rounded-[var(--radius-card)]", className)}
      style={{
        backgroundColor: `color-mix(in srgb, ${topicColor(categorySlug)} 18%, transparent)`,
      }}
    >
      {src ? null : (
        <div
          aria-hidden
          className="absolute inset-0 flex items-center justify-center gap-[3cqw]"
          style={{
            backgroundImage: `radial-gradient(circle at 85% 15%, color-mix(in srgb, ${topicColor(categorySlug)} 35%, transparent), transparent 60%)`,
          }}
        >
          <LogoMark variant="color" className="h-auto w-[18cqw] shrink-0" />
          <span
            className="font-display leading-none font-bold tracking-tight"
            style={{ color: topicColor(categorySlug), fontSize: "8cqw" }}
          >
            {getCategory(categorySlug)?.name ?? "Limepost"}
          </span>
        </div>
      )}
      {src ? (
        <Image
          src={src}
          alt={alt ?? ""}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={skipImageOptimizer || mustHotlink(src)}
          className="object-cover"
          style={{ objectPosition: focus }}
        />
      ) : null}
    </div>
  );
}
