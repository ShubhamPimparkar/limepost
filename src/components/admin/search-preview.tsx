import { LogoMark } from "@/components/logo-mark";
import { cn } from "@/lib/utils";

type Props = {
  siteName: string;
  host: string;
  path: string[];
  title: string;
  description: string;
  date?: string;
};

/** A close match to a Google result card, so writers see roughly what searchers will see. */
export function SearchPreview({ siteName, host, path, title, description, date }: Props) {
  return (
    <div className="border-border rounded-xl border bg-white p-4 text-left font-[Arial,Helvetica,sans-serif] dark:bg-[#1f1f1f]">
      <div className="flex items-center gap-3">
        <span
          aria-hidden
          className="grid size-7 shrink-0 place-items-center rounded-full bg-[#0b0c10]"
        >
          {/* Same as the site favicon: the lemon mark on the dark tile. */}
          <LogoMark variant="color" size={20} />
        </span>
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="truncate text-sm text-[#202124] dark:text-[#dadce0]">{siteName}</span>
          <span className="truncate text-xs text-[#4d5156] dark:text-[#bdc1c6]">
            https://{host}
            {path.map((p, i) => (
              <span key={`${p}-${i}`}> › {p}</span>
            ))}
          </span>
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-xl leading-snug text-[#1a0dab] dark:text-[#99c3ff]">
        {title}
      </p>
      <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#4d5156] dark:text-[#bdc1c6]">
        {date ? <span className="text-[#70757a] dark:text-[#9aa0a6]">{date} — </span> : null}
        {description}
      </p>
    </div>
  );
}

/** Character count with a small meter: green inside the ideal range, amber short, red too long. */
export function LengthMeter({
  length,
  ideal,
  max,
  id,
}: {
  length: number;
  ideal: [number, number];
  max: number;
  id: string;
}) {
  const [low, high] = ideal;
  const tone = length === 0 ? "empty" : length > high ? "long" : length < low ? "short" : "good";
  const colour = {
    empty: "var(--muted)",
    short: "var(--topic-movies-tv)",
    good: "var(--topic-sports)",
    long: "var(--topic-news)",
  }[tone];
  const hint = {
    empty: "Empty — we'll use the headline or standfirst.",
    short: `A little short. Aim for ${low}–${high}.`,
    good: "Good length.",
    long: `Too long — Google will cut it off after about ${high}.`,
  }[tone];
  return (
    <div id={id} className="flex flex-col gap-1.5">
      <div className="bg-surface-2 h-1.5 overflow-hidden rounded-full" aria-hidden>
        <div
          className={cn("h-full rounded-full transition-[width]")}
          style={{ width: `${Math.min(100, (length / max) * 100)}%`, backgroundColor: colour }}
        />
      </div>
      <p className="text-muted flex justify-between text-xs">
        <span>{hint}</span>
        <span className="tabular-nums">
          {length}/{high}
        </span>
      </p>
    </div>
  );
}

/**
 * What a shared link looks like on WhatsApp, X or LinkedIn. Mirrors the generated
 * Open Graph card (src/lib/seo/og-card.tsx), or the cover image when the post has one.
 */
export function SocialPreview({
  host,
  title,
  description,
  topic,
  topicHex,
  image,
}: {
  host: string;
  title: string;
  description: string;
  topic: string;
  topicHex: string;
  image?: string;
}) {
  return (
    <div className="border-border bg-background overflow-hidden rounded-xl border">
      <div className="relative flex aspect-[1.91/1] flex-col justify-between overflow-hidden bg-[#0b0c10] p-[6%] text-[#f4f5f7]">
        {image ? (
          // eslint-disable-next-line @next/next/no-img-element -- preview only
          <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
        ) : (
          <>
            <span className="flex items-center gap-1.5 text-[clamp(10px,1.6vw,14px)] font-bold">
              <LogoMark variant="color" size={18} /> limepost
            </span>
            <span className="flex flex-col gap-2">
              <span
                className="w-fit rounded-full px-2 py-0.5 text-[10px] font-bold text-[#0b0c10]"
                style={{ backgroundColor: topicHex }}
              >
                {topic}
              </span>
              <span className="font-display line-clamp-3 text-[clamp(14px,2.2vw,22px)] leading-tight font-bold">
                {title}
              </span>
            </span>
            <span
              className="absolute inset-x-0 bottom-0 h-1.5"
              style={{ backgroundColor: topicHex }}
            />
          </>
        )}
      </div>
      <div className="border-border bg-surface-2 flex flex-col gap-0.5 border-t px-3 py-2.5">
        <span className="text-muted text-[11px] tracking-wide uppercase">{host}</span>
        <span className="line-clamp-1 text-sm font-semibold">{title}</span>
        <span className="text-muted line-clamp-1 text-xs">{description}</span>
      </div>
    </div>
  );
}
