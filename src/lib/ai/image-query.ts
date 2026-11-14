import { z } from "zod";
import { keywordQuery } from "@/lib/images/keywords";
import { generateJson, isAiConfigured } from "./gemini";

const SYSTEM = `You pick search terms for a free stock-photo library (Openverse: Wikimedia Commons,
Flickr, WordPress photos) to illustrate a news story.
Rules:
- Describe a generic, photographable scene or object that fits the story, e.g. "airport departures
  board", "empty airport terminal", "stock market screen", "cricket stadium night".
- Never use names of real people, brands, teams or events: free libraries rarely have them, and a
  photo of a real person could mislead readers.
- 2 to 4 plain English words each, most fitting first.
Reply with JSON only: {"queries": ["...", "...", "..."]}`;

/** Up to 3 search queries for a cover image, AI-written when Gemini is configured. */
export async function imageQueries(input: {
  title: string;
  excerpt?: string;
  topic?: string;
}): Promise<{ queries: string[]; ai: boolean }> {
  const fallback = [keywordQuery(input.title), input.topic ?? ""].filter(Boolean);
  if (!isAiConfigured() || !input.title.trim()) return { queries: fallback, ai: false };
  try {
    const { data } = await generateJson(
      SYSTEM,
      `Topic: ${input.topic ?? ""}\nHeadline: ${input.title}\nSummary: ${input.excerpt ?? ""}`,
    );
    const parsed = z
      .object({ queries: z.array(z.string().trim().min(2).max(60)).min(1).max(5) })
      .safeParse(data);
    if (!parsed.success) return { queries: fallback, ai: false };
    return { queries: [...new Set(parsed.data.queries)].slice(0, 3), ai: true };
  } catch {
    return { queries: fallback, ai: false };
  }
}
