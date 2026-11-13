import { adClient, publisherId } from "@/lib/ads";

/** Authorised Digital Sellers file. AdSense asks for this before serving ads at full rate. */
export function GET() {
  const body = adClient
    ? `google.com, ${publisherId()}, DIRECT, f08c47fec0942fa0\n`
    : "# Ads are not set up yet.\n";
  return new Response(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
