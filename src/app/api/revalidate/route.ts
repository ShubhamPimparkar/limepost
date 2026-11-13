import { timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";

/**
 * On-demand revalidation: refresh cached pages right after content changes.
 *
 *   POST /api/revalidate
 *   x-revalidate-secret: <REVALIDATE_SECRET>
 *   { "paths": ["/", "/tech", "/tech/passkeys-explained"] }
 *
 * Called by the admin panel on publish (Milestone 4) or by a Supabase webhook.
 */
function isAuthorised(request: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET;
  const given = request.headers.get("x-revalidate-secret");
  if (!secret || !given) return false;
  const a = Buffer.from(secret);
  const b = Buffer.from(given);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function POST(request: NextRequest) {
  if (!isAuthorised(request)) {
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Body must be JSON" }, { status: 400 });
  }

  const paths = (body as { paths?: unknown }).paths;
  const valid =
    Array.isArray(paths) &&
    paths.length > 0 &&
    paths.length <= 50 &&
    paths.every((p) => typeof p === "string" && p.startsWith("/") && p.length <= 300);
  if (!valid) {
    return NextResponse.json(
      { error: "Send { paths: string[] } with 1–50 paths starting with /" },
      { status: 400 },
    );
  }

  for (const path of paths as string[]) revalidatePath(path);
  return NextResponse.json({ revalidated: paths, at: new Date().toISOString() });
}
