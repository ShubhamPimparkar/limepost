import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron";
import { fillMissingCovers } from "@/lib/images/ai-cover";
import { runAutoDesk } from "@/lib/news/auto/desk";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Automated news desk: writes at most one story per call. Called right after the news fetch by
 * .github/workflows/fetch-news.yml with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const db = createAdminClient();
  if (!db)
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not set" }, { status: 503 });
  const started = Date.now();
  try {
    const result = await runAutoDesk(db);
    // Use leftover time to give cover-less auto drafts an AI illustration.
    const covers = await fillMissingCovers(db, { deadline: started + 270_000 }).catch(() => 0);
    return NextResponse.json({ ...result, coversAdded: covers });
  } catch (err) {
    console.error("[auto-desk] cron run failed", err);
    return NextResponse.json({ status: "failed", message: "Run crashed" }, { status: 500 });
  }
}
