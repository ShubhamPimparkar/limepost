/** Plain words of a headline for an image search; no AI, so it is instant and works anywhere. */
const STOP = new Set(
  "a an and are as at be by for from has have in into is it its of on or over says say said than that the their this to up was were will with after before amid new how why what who".split(
    " ",
  ),
);

export function keywordQuery(title: string): string {
  const words = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP.has(w));
  return [...new Set(words)].slice(0, 3).join(" ");
}
