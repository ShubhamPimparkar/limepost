import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron";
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
  try {
    return NextResponse.json(await runAutoDesk(db));
  } catch (err) {
    console.error("[auto-desk] cron run failed", err);
    return NextResponse.json({ status: "failed", message: "Run crashed" }, { status: 500 });
  }
}
