/**
 * Minimal Gemini client (REST generateContent). Import only from server code (actions, route
 * handlers): GEMINI_API_KEY has no NEXT_PUBLIC_ prefix, so it is never sent to the browser.
 * Tries the configured model first, then falls back if a model is unavailable or rate-limited.
 */
const ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models";
/**
 * Tried in order. Measured on the free tier (12 Nov 2026): 3.1-flash-lite wrote a full draft in ~3 s;
 * 3.5/3.6 Flash were often "high demand" (503); 3.8 Flash didn't answer within 20 s; 2.5 models are
 * closed to new users. Override the first choice with GEMINI_MODEL.
 */
const DEFAULT_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite", "gemini-3.5-flash-lite"];
/** Per model: a slow or stuck model shouldn't hold the button for a minute. */
const TIMEOUT_MS = 25_000;

export class AiError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "AiError";
  }
}

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY);
}

function models(): string[] {
  const configured = process.env.GEMINI_MODEL?.trim();
  return [...new Set([configured, ...DEFAULT_MODELS].filter((m): m is string => Boolean(m)))];
}

type GeminiResponse = {
  candidates?: {
    content?: { parts?: { text?: string; thought?: boolean }[] };
    finishReason?: string;
  }[];
  promptFeedback?: { blockReason?: string };
  error?: { message?: string; status?: string };
};

/** Pulls the JSON object out of a model reply (tolerates ```json fences or stray text around it). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)?.[1];
  const candidate = (fenced ?? text).trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) throw new AiError("The AI reply wasn't valid JSON.");
  return JSON.parse(candidate.slice(start, end + 1));
}

async function callModel(model: string, system: string, prompt: string): Promise<string> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new AiError("GEMINI_API_KEY is not set in .env.local.");

  const res = await fetch(`${ENDPOINT}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.7,
        maxOutputTokens: 8192,
      },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });

  const body = (await res.json().catch(() => ({}))) as GeminiResponse;
  if (!res.ok) {
    const detail = body.error?.message ?? res.statusText;
    throw new AiError(detail, res.status);
  }
  if (body.promptFeedback?.blockReason) {
    throw new AiError(`Gemini declined this request (${body.promptFeedback.blockReason}).`, 400);
  }
  const text = (body.candidates?.[0]?.content?.parts ?? [])
    .filter((p) => !p.thought && p.text)
    .map((p) => p.text)
    .join("");
  if (!text) throw new AiError("Gemini returned an empty reply. Try again.", 502);
  return text;
}

/** Asks for JSON and returns the parsed value plus the model that answered. */
export async function generateJson(
  system: string,
  prompt: string,
): Promise<{ data: unknown; model: string }> {
  let lastError: unknown;
  for (const model of models()) {
    try {
      const text = await callModel(model, system, prompt);
      return { data: extractJson(text), model };
    } catch (err) {
      lastError = err;
      // Try the next model when this one is missing, overloaded, out of free quota, slow, or replied
      // with something unusable. Stop on errors another model won't fix (bad key, blocked prompt).
      const timedOut = err instanceof Error && err.name === "TimeoutError";
      const status = err instanceof AiError ? err.status : undefined;
      const retryable =
        timedOut ||
        status === undefined ||
        [404, 429, 500, 502, 503, 504].includes(status) ||
        (status === 400 && /model/i.test(String((err as Error).message)));
      if (!retryable) break;
    }
  }
  throw friendlyError(lastError);
}

function friendlyError(err: unknown): AiError {
  if (err instanceof Error && err.name === "TimeoutError")
    return new AiError("Gemini took too long to answer. Try again.");
  if (!(err instanceof AiError))
    return new AiError("Couldn't reach Gemini. Check your internet connection.");
  switch (err.status) {
    case 400:
      return /api key/i.test(err.message)
        ? new AiError("Gemini rejected the API key. Check GEMINI_API_KEY in .env.local.", 400)
        : err;
    case 403:
      return new AiError(
        "This API key isn't allowed to use Gemini. Check the key in Google AI Studio.",
        403,
      );
    case 429:
      return new AiError(
        "Gemini's free limit is used up for now. Wait a minute and try again.",
        429,
      );
    case 503:
      return new AiError(
        "Gemini is busy right now (high demand on the free tier). Try again in a minute.",
        503,
      );
    default:
      return err;
  }
}
