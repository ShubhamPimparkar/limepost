import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron";
import { runAutoDesk } from "@/lib/news/auto/desk";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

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
  const result = await runAutoDesk(db);
  return NextResponse.json(result);
}
