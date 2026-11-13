import { NextResponse, type NextRequest } from "next/server";
import { cronAuthorised } from "@/lib/cron";
import { dueKinds, sendDigest, type DigestRun } from "@/lib/newsletter/digest";
import { newsletterReady, type Frequency } from "@/lib/newsletter/subscribers";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Daily digest every morning, weekly digest on Sundays. Called once a day by
 * .github/workflows/newsletter.yml (or Vercel Cron). `?kind=daily|weekly` forces one kind.
 */
export async function GET(request: NextRequest) {
  if (!cronAuthorised(request))
    return NextResponse.json({ error: "Unauthorised" }, { status: 401 });
  if (!newsletterReady())
    return NextResponse.json(
      { error: "Set SUPABASE_SERVICE_ROLE_KEY and RESEND_API_KEY to send newsletters" },
      { status: 503 },
    );

  const forced = request.nextUrl.searchParams.get("kind");
  const kinds: Frequency[] =
    forced === "daily" || forced === "weekly" ? [forced] : dueKinds(new Date());
  const runs: DigestRun[] = [];
  for (const kind of kinds) runs.push(await sendDigest(kind));
  return NextResponse.json({ runs });
}
