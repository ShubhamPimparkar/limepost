import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const FILE_PATH = join(process.cwd(), "src/content/topic-intervals.json");

/**
 * Reads topic intervals from the local JSON fallback file.
 * Used when the database column `topic_intervals` has not yet been migrated.
 */
export async function readLocalTopicIntervals(): Promise<Record<string, number>> {
  try {
    const raw = await readFile(FILE_PATH, "utf8");
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clean: Record<string, number> = {};
    if (parsed && typeof parsed === "object") {
      for (const [k, v] of Object.entries(parsed)) {
        const num = Number(v);
        if (!Number.isNaN(num) && num >= 1 && num <= 168) {
          clean[k] = Math.round(num);
        }
      }
    }
    return clean;
  } catch {
    return {};
  }
}

/**
 * Writes topic intervals to the local JSON fallback file.
 */
export async function writeLocalTopicIntervals(intervals: Record<string, number>): Promise<void> {
  try {
    await writeFile(FILE_PATH, JSON.stringify(intervals, null, 2), "utf8");
  } catch {
    // On read-only environments (e.g. AWS Lambda without /tmp), ignore file write errors.
  }
}
