import { timingSafeEqual } from "node:crypto";
import type { NextRequest } from "next/server";

/** Scheduled jobs call with `Authorization: Bearer <CRON_SECRET>` (GitHub Actions or Vercel Cron). */
export function cronAuthorised(request: NextRequest): boolean {
  const secret = process.env.CRON_SECRET;
  const header = request.headers.get("authorization") ?? "";
  if (!secret || !header.startsWith("Bearer ")) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(header.slice(7));
  return a.length === b.length && timingSafeEqual(a, b);
}
