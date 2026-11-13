import type { Paginated } from "./types";

export const PAGE_SIZE = 12;

export function paginate<T>(all: readonly T[], page: number, pageSize: number): Paginated<T> {
  const total = all.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const start = (page - 1) * pageSize;
  return { items: all.slice(start, start + pageSize), total, page, pageSize, totalPages };
}

/** Parses a `/page/[n]` segment. Returns null for anything that is not an integer ≥ 2. */
export function parsePageParam(value: string): number | null {
  if (!/^\d+$/.test(value)) return null;
  const n = Number(value);
  return n >= 2 && n <= 10_000 ? n : null;
}
