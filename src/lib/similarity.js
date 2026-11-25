/**
 * Word-overlap similarity, used to catch the same decision saved twice with
 * slightly different wording (the agent may rephrase a title each time).
 */

const STOPWORDS = new Set([
  'the', 'and', 'for', 'with', 'from', 'into', 'over', 'than', 'that', 'this', 'will', 'use',
  'using', 'our', 'are', 'was', 'were', 'not', 'rather', 'instead', 'all', 'any', 'its', 'it',
  'we', 'to', 'of', 'on', 'in', 'as', 'by', 'at', 'be', 'or', 'an', 'a',
]);

/** Distinct meaningful words (3+ characters, no stopwords). */
export function tokens(text) {
  const words = String(text ?? '')
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/)
    .map((w) => w.replace(/^[.]+|[.]+$/g, ''))
    .filter((w) => w.length >= 3 && !STOPWORDS.has(w));
  return new Set(words);
}

/** Jaccard index: shared words divided by all distinct words (0 to 1). */
export function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let shared = 0;
  for (const word of a) if (b.has(word)) shared += 1;
  return shared / (a.size + b.size - shared);
}

/** Title-only and title-plus-decision overlap between two decisions. */
export function decisionSimilarity(x, y) {
  return {
    title: jaccard(tokens(x.title), tokens(y.title)),
    full: jaccard(tokens(`${x.title} ${x.decision}`), tokens(`${y.title} ${y.decision}`)),
  };
}

/**
 * Two decisions from the same source count as duplicates when their titles
 * are nearly the same, or their titles and decision text overlap heavily.
 * Short titles alone (e.g. "Use MySQL" vs "Use PostgreSQL") are not enough.
 */
export function isLikelyDuplicate(x, y) {
  const { title, full } = decisionSimilarity(x, y);
  return title >= 0.75 || full >= 0.5;
}
