import {
  adClient,
  adFormats,
  adSizes,
  adSlot,
  showAdPlaceholders,
  type AdPlacement,
} from "@/lib/ads";
import { cn } from "@/lib/utils";
import { AdUnit } from "./ad-unit";

/**
 * An ad position with its space reserved up front. Renders nothing in production until AdSense is
 * configured for this placement; shows a labelled outline in development.
 */
export function AdSlot({ placement, className }: { placement: AdPlacement; className?: string }) {
  const slot = adSlot(placement);
  const size = adSizes[placement];
  if (!slot && !showAdPlaceholders) return null;

  return (
    <aside
      aria-label="Advertisement"
      className={cn(
        "flex w-full flex-col items-center justify-center gap-1.5",
        size.className,
        className,
      )}
    >
      <span className="text-muted text-[11px] tracking-widest uppercase">Advertisement</span>
      {slot ? (
        <AdUnit client={adClient} slot={slot} {...adFormats[placement]} />
      ) : (
        <div className="border-border text-muted grid w-full flex-1 place-items-center rounded-xl border border-dashed text-xs">
          Ad slot · {placement} · {size.label}
        </div>
      )}
    </aside>
  );
}
