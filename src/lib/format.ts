const dateFormatter = new Intl.DateTimeFormat("en-IN", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Asia/Kolkata",
});

/** "11 Nov 2026" — fixed time zone so server and browser render the same text. */
export function formatDate(iso: string): string {
  return dateFormatter.format(new Date(iso));
}

/** Minutes to read at ~220 words per minute, at least 1. */
export function readingTime(html: string): number {
  const words = html
    .replace(/<[^>]+>/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 220));
}

/** "just now", "12 min ago", "3 h ago", "2 d ago", then a date. */
export function formatRelative(iso: string, now: Date = new Date()): string {
  const seconds = Math.max(0, Math.round((now.getTime() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return formatDate(iso);
}

const compactFormatter = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});

/** 950 → "950", 1234 → "1.2K", 2_500_000 → "2.5M". */
export function formatCount(n: number): string {
  return compactFormatter.format(Math.max(0, Math.floor(n)));
}

/** "1 read" / "1.2K reads". */
export function formatReads(n: number): string {
  return `${formatCount(n)} ${n === 1 ? "read" : "reads"}`;
}
