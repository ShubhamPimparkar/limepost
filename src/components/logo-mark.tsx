import type { CSSProperties } from "react";

/**
 * The Limepost mark: the letters "lp", the p's bowl a lemon slice, a leaf on the l.
 * Plain SVG with inline fills so it renders the same in pages, OG images (Satori) and icons.
 * Master files: public/brand/*.svg.
 */
export const BRAND = {
  lime: "#C8F135",
  ink: "#0B0C10",
  pith: "#FBFDF0",
  leaf: "#2BD98A",
  leafDark: "#1E9E5F",
} as const;

/** Eight lemon segments around (70.2, 54). */
export const SEGMENTS =
  "M72.42 54.92 L83.57 54.93 A13.4 13.4 0 0 1 80.31 62.79 Z M71.12 56.22 L78.99 64.11 A13.4 13.4 0 0 1 71.13 67.37 Z M69.28 56.22 L69.27 67.37 A13.4 13.4 0 0 1 61.41 64.11 Z M67.98 54.92 L60.09 62.79 A13.4 13.4 0 0 1 56.83 54.93 Z M67.98 53.08 L56.83 53.07 A13.4 13.4 0 0 1 60.09 45.21 Z M69.28 51.78 L61.41 43.89 A13.4 13.4 0 0 1 69.27 40.63 Z M71.12 51.78 L71.13 40.63 A13.4 13.4 0 0 1 78.99 43.89 Z M72.42 53.08 L80.31 45.21 A13.4 13.4 0 0 1 83.57 53.07 Z";
export const LEAF = "M24 11 C 24 4, 30 0, 38 1 C 37 8, 31 12, 24 11 Z";

type Variant =
  /** Lime on dark backgrounds. */
  | "color"
  /** Ink and lime, for light backgrounds. */
  | "mono"
  /** Ink only, no leaf: on a lime tile (app icon). */
  | "tile";

export function LogoMark({
  variant = "color",
  size = 32,
  className,
  style,
  title,
}: {
  variant?: Variant;
  size?: number;
  className?: string;
  style?: CSSProperties;
  /** Set when the mark stands alone as the only label; otherwise it is decorative. */
  title?: string;
}) {
  const letter = variant === "color" ? BRAND.lime : BRAND.ink;
  const pith = variant === "color" ? BRAND.pith : BRAND.lime;
  const segments = variant === "color" ? BRAND.lime : BRAND.ink;
  const leaf = variant === "color" ? BRAND.leaf : variant === "mono" ? BRAND.leafDark : null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 100 100"
      className={className}
      style={style}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <rect x="16" y="10" width="14" height="64" rx="7" fill={letter} />
      {leaf ? <path d={LEAF} fill={leaf} /> : null}
      <circle cx="70.2" cy="54" r="20" fill={letter} />
      <circle cx="70.2" cy="54" r="16.2" fill={pith} />
      <path
        d={SEGMENTS}
        fill={segments}
        stroke={segments}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect x="40" y="34" width="14" height="60" rx="7" fill={letter} />
    </svg>
  );
}
