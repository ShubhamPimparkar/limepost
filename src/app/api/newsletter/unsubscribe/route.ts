import { NextResponse, type NextRequest } from "next/server";
import { setSubscribed } from "@/lib/newsletter/subscribers";

/** RFC 8058 one-click unsubscribe: mail apps POST here from the List-Unsubscribe header. */
export async function POST(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  await setSubscribed(token, false).catch(() => false);
  return new NextResponse("Unsubscribed", { status: 200 });
}

/** Someone opened the header link in a browser: show the page with a confirm button. */
export function GET(request: NextRequest) {
  const token = request.nextUrl.searchParams.get("token") ?? "";
  return NextResponse.redirect(
    new URL(`/newsletter/manage?token=${encodeURIComponent(token)}&unsubscribe=1`, request.url),
  );
}
