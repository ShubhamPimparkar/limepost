import type { CSSProperties } from "react";

/**
 * The Limepost mark: a tilted lemon with a leaf, carrying three headline lines ("fresh news").
 * Plain SVG with inline fills so it renders the same in pages, OG images (Satori) and icons.
 * Master files: public/brand/*.svg.
 */
export const BRAND = {
  lemon: "#FFE14D",
  lime: "#C8F135",
  ink: "#0B0C10",
  leaf: "#2BD98A",
  leafDark: "#1E9E5F",
} as const;

export const LEMON =
  "M8 50 C 8 47, 11 45, 14 44 C 20 28, 36 22, 50 22 C 64 22, 80 28, 86 44 C 89 45, 92 47, 92 50 C 92 53, 89 55, 86 56 C 80 72, 64 78, 50 78 C 36 78, 20 72, 14 56 C 11 55, 8 53, 8 50 Z";
export const LEAF = "M86 44 C 88 34, 94 28, 99 26 C 99 34, 94 41, 88 44 Z";
/** The three headline lines: [x, y, width, height]. */
export const LINES: readonly (readonly [number, number, number, number])[] = [
  [28, 38, 44, 7],
  [28, 49, 34, 6],
  [28, 59, 22, 6],
];

type Variant =
  /** Yellow lemon for dark backgrounds. */
  | "color"
  /** Yellow lemon with an ink outline, for light backgrounds. */
  | "mono"
  /** Ink lemon, no leaf: on a lemon-yellow tile (app icon). */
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
  const body = variant === "tile" ? BRAND.ink : BRAND.lemon;
  const lines = variant === "tile" ? BRAND.lemon : BRAND.ink;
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
      <g transform="rotate(-20 50 50)">
        <path
          d={LEMON}
          fill={body}
          stroke={variant === "mono" ? BRAND.ink : undefined}
          strokeWidth={variant === "mono" ? 2.5 : undefined}
        />
        {leaf ? <path d={LEAF} fill={leaf} /> : null}
        {LINES.map(([x, y, w, h]) => (
          <rect key={y} x={x} y={y} width={w} height={h} rx={h / 2} fill={lines} />
        ))}
      </g>
    </svg>
  );
}
