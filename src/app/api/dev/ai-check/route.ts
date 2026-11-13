import { NextResponse, type NextRequest } from "next/server";
import { draftFromNews } from "@/lib/ai/drafts";

export const dynamic = "force-dynamic";

/**
 * Development-only Gemini connectivity check. Never shows the key.
 * Returns 404 in production and for any non-localhost request.
 */
export async function GET(request: NextRequest) {
  const host = request.headers.get("host") ?? "";
  if (process.env.NODE_ENV !== "development" || !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) {
    return new NextResponse("Not found", { status: 404 });
  }
  const key = process.env.GEMINI_API_KEY;
  const report: Record<string, unknown> = {
    keyPresent: Boolean(key),
    keyLength: key?.length ?? 0,
    configuredModel: process.env.GEMINI_MODEL ?? null,
  };
  if (!key) return NextResponse.json(report);

  // ?yt=query tests YouTube Data API search with the configured key.
  const yt = request.nextUrl.searchParams.get("yt");
  if (yt) {
    const ytKey = process.env.YOUTUBE_API_KEY ?? key;
    const params = new URLSearchParams({
      part: "snippet",
      type: "video",
      videoEmbeddable: "true",
      maxResults: "1",
      q: yt,
    });
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
      headers: { "x-goog-api-key": ytKey },
      cache: "no-store",
    });
    const body = await res.text();
    return NextResponse.json({
      status: res.status,
      usingKey: process.env.YOUTUBE_API_KEY ? "YOUTUBE_API_KEY" : "GEMINI_API_KEY",
      body: body.slice(0, 700),
    });
  }

  // ?draft=1 runs the real drafting pipeline (model chain + parsing) on a sample story.
  if (request.nextUrl.searchParams.get("draft") === "1") {
    const started = Date.now();
    try {
      const d = await draftFromNews({
        title:
          request.nextUrl.searchParams.get("title") ??
          "Netflix's hit spy thriller returns and takes over streaming charts",
        summary:
          "Netflix's Black Doves is back with new episodes, and Keira Knightley's spy thriller is climbing the streaming charts.",
        sourceName: "Polygon",
        topic: "Movies & TV",
        url: "https://www.polygon.com/",
      });
      return NextResponse.json({
        ok: true,
        model: d.model,
        ms: Date.now() - started,
        headlines: d.headlines,
        standfirst: d.standfirst,
        words: d.html
          .replace(/<[^>]+>/g, " ")
          .split(/\s+/)
          .filter(Boolean).length,
        sections: d.sections.length,
        tags: d.tags,
        seoTitle: d.seoTitle,
        report: d.report,
        links: [...d.html.matchAll(/<a href="([^"]+)">([^<]*)<\/a>/g)]
          .filter((m) => !m[0].includes("data-embed"))
          .map((m) => `${m[2]} → ${m[1]}`),
        embeds: [...d.html.matchAll(/data-src="([^"]+)"/g)].map((m) => m[1]),
      });
    } catch (err) {
      return NextResponse.json({
        ok: false,
        ms: Date.now() - started,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const base = "https://generativelanguage.googleapis.com/v1beta";
  const timed = async (label: string, url: string, init?: RequestInit) => {
    const started = Date.now();
    try {
      const res = await fetch(url, {
        ...init,
        signal: AbortSignal.timeout(45_000),
        cache: "no-store",
      });
      const text = await res.text();
      report[label] = {
        status: res.status,
        ms: Date.now() - started,
        chars: text.length,
        body: text.slice(0, 300),
      };
      return { res, text };
    } catch (err) {
      report[label] = {
        error: err instanceof Error ? `${err.name}: ${err.message}` : String(err),
        cause:
          err instanceof Error && err.cause
            ? String((err.cause as Error).message ?? err.cause)
            : undefined,
        ms: Date.now() - started,
      };
      return null;
    }
  };

  const list = await timed("listModels", `${base}/models?pageSize=200`, {
    headers: { "x-goog-api-key": key },
  });
  if (list?.res.ok) {
    try {
      const names = (JSON.parse(list.text).models ?? [])
        .filter((m: { supportedGenerationMethods?: string[] }) =>
          m.supportedGenerationMethods?.includes("generateContent"),
        )
        .map((m: { name: string }) => m.name.replace("models/", ""));
      report.listModels = {
        status: 200,
        ms: (report.listModels as { ms: number }).ms,
        generateContentModels: names,
      };
    } catch {
      /* keep raw body */
    }
  }

  const requested = request.nextUrl.searchParams.get("models");
  const toTry = requested
    ? requested
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean)
        .slice(0, 5)
    : ["gemini-3.8-flash", "gemini-3.5-flash-lite"];
  const long = request.nextUrl.searchParams.get("long") === "1";
  for (const model of toTry) {
    await timed(`generate:${model}`, `${base}/models/${model}:generateContent`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": key },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: long
                  ? 'Write a 400-word neutral news explainer about why monsoon timing matters for Indian farmers. Reply as JSON: {"headlines":["…","…","…"],"standfirst":"…","sections":[{"heading":"…","paragraphs":["…"]}],"tags":["…"],"seoTitle":"…","metaDescription":"…"}'
                  : 'Reply with {"ok":true}',
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
          maxOutputTokens: long ? 8192 : 50,
        },
      }),
    });
  }
  return NextResponse.json(report);
}
