/**
 * Chooses which inbox story the automated desk should write next. Pure functions, so the ranking
 * can be tested without a database.
 */

export type Candidate = {
  id: string;
  title: string;
  url: string;
  summary: string;
  sourceId: string;
  sourceName: string;
  categoryId: number;
  categorySlug: string;
  publishedAt: string;
};

const STOP = new Set(
  "a an the and or but of to in on at for with by from as is are was were be been it its this that these those after over into amid says said will can new how why what who when where than more out up off about not no his her their our your you we they he she i".split(
    " ",
  ),
);

/** Meaningful words of a headline, for comparing stories. */
export function headlineTokens(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .normalize("NFKD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9 ]+/g, " ")
      .split(/\s+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      // Light stemming so "tests"/"test" and "called"/"call" match.
      .map((w) => (w.length > 5 ? w.replace(/(ing|ed|es|s)$/, "") : w.replace(/s$/, ""))),
  );
}

export function similarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let shared = 0;
  for (const w of a) if (b.has(w)) shared++;
  return shared / (a.size + b.size - shared);
}

/** Headlines this alike are treated as the same story. */
export const SAME_STORY = 0.34;

export type Ranked = Candidate & { score: number; outlets: number };

/**
 * Scores fresh stories: covered by more outlets ranks higher (it's what people are reading about),
 * newer ranks higher, and topics that already got a story today rank lower so the day stays varied.
 * Stories too close to something already on the site are dropped.
 */
export function rankCandidates(
  candidates: Candidate[],
  context: {
    now: number;
    /** Every fresh inbox headline, including other outlets' takes on the same story. */
    pool: { title: string; sourceId: string }[];
    /** Titles of recent Limepost posts, to avoid writing the same story twice. */
    recentPostTitles: string[];
    /** How many auto stories each topic got today. */
    topicCountsToday: Record<string, number>;
  },
): Ranked[] {
  const poolTokens = context.pool.map((p) => ({
    sourceId: p.sourceId,
    t: headlineTokens(p.title),
  }));
  const recent = context.recentPostTitles.map(headlineTokens);

  return candidates
    .map((c) => {
      const t = headlineTokens(c.title);
      const outlets = new Set(
        poolTokens.filter((p) => similarity(t, p.t) >= SAME_STORY).map((p) => p.sourceId),
      );
      outlets.add(c.sourceId);
      const ageHours = Math.max(0, (context.now - Date.parse(c.publishedAt)) / 3_600_000);
      const score =
        (outlets.size - 1) * 4 +
        Math.max(0, 8 - ageHours) +
        Math.min(3, t.size / 3) -
        (context.topicCountsToday[c.categorySlug] ?? 0) * 3;
      return { ...c, score, outlets: outlets.size, tokens: t };
    })
    .filter((c) => c.tokens.size >= 3 && !recent.some((r) => similarity(c.tokens, r) >= SAME_STORY))
    .sort((a, b) => b.score - a.score)
    .map((c) => {
      const { tokens, ...rest } = c;
      void tokens;
      return rest;
    });
}
