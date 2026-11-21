/** Checks an AI draft must pass before the automated desk keeps it. Pure, so it can be tested. */

/** A real news story; Google cares about usefulness, not a word count, so this is only a floor. */
export const MIN_WORDS = 300;
/** Share of the draft's 8-word runs that may also appear in the source (covers short quotes). */
export const MAX_COPIED_SHARE = 0.04;

const plain = (html: string) =>
  html
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .toLowerCase();

const words = (text: string) => text.match(/[a-z0-9']+/g) ?? [];

export function wordCount(html: string): number {
  return words(plain(html)).length;
}

function shingles(list: string[], n = 8): string[] {
  const out: string[] = [];
  for (let i = 0; i + n <= list.length; i++) out.push(list.slice(i, i + n).join(" "));
  return out;
}

/** Fraction of the draft's 8-word phrases that appear word-for-word in the source text. */
export function copiedShare(draftHtml: string, sourceText: string): number {
  const draft = shingles(words(plain(draftHtml)));
  if (draft.length === 0) return 0;
  const source = new Set(shingles(words(sourceText.toLowerCase())));
  return draft.filter((s) => source.has(s)).length / draft.length;
}

export type QualityResult = { ok: true } | { ok: false; reason: string };

export function checkDraft(
  draft: { title: string; html: string },
  sourceText: string,
): QualityResult {
  const n = wordCount(draft.html);
  if (n < MIN_WORDS) return { ok: false, reason: `Too short (${n} words)` };
  if (draft.title.length < 20 || draft.title.length > 110)
    return { ok: false, reason: "Headline length out of range" };
  const copied = copiedShare(draft.html, sourceText);
  if (copied > MAX_COPIED_SHARE)
    return { ok: false, reason: `Too close to the source wording (${Math.round(copied * 100)}%)` };
  return { ok: true };
}
