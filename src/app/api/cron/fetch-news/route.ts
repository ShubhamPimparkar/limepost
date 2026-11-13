import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron";
import { fetchSources } from "@/lib/news/fetcher";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Scheduled news fetch. Called every 30 minutes by .github/workflows/fetch-news.yml
 * (or Vercel Cron on a paid plan) with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: NextRequest) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  const db = createAdminClient();
  if (!db)
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not set" }, { status: 503 });

  const summary = await fetchSources(db);
  return NextResponse.json({
    sources: summary.sources,
    added: summary.added,
    failed: summary.failed,
    at: summary.finishedAt,
  });
}
