import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { getPublicClient } from "@/lib/supabase/public";

/** Crawlers, previews and monitors shouldn't count as readers. */
const BOT =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|embedly|lighthouse|headless|monitor|curl|wget|python|axios|node-fetch/i;

const Body = z.object({ postId: z.uuid() });

/** Counts one read. The browser calls this once per story per session (see ReadTracker). */
export async function POST(request: NextRequest) {
  if (!hasSupabaseEnv()) return new NextResponse(null, { status: 204 });
  if (BOT.test(request.headers.get("user-agent") ?? ""))
    return new NextResponse(null, { status: 204 });
  // Only our own pages may count reads.
  const origin = request.headers.get("origin");
  if (origin && origin !== request.nextUrl.origin) return new NextResponse(null, { status: 403 });

  const parsed = Body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new NextResponse(null, { status: 400 });

  const { error } = await getPublicClient().rpc("record_post_view", {
    p_post_id: parsed.data.postId,
  });
  if (error) console.error("record_post_view", error.message);
  return new NextResponse(null, { status: 204 });
}
