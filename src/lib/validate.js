/**
 * Input checks. Rovo fills action inputs with an LLM, so they can be wrong or
 * invented. Everything is validated here, and anything security-relevant
 * (which page or work item we are on, who the user is) comes from the
 * deterministic context instead of the inputs.
 */

export const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]+-\d+$/;
export const PROJECT_KEY_RE = /^[A-Z][A-Z0-9_]+$/;
export const PAGE_ID_RE = /^\d+$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const SAVE_STATUSES = ['proposed', 'accepted', 'rejected'];
export const REF_RE = /^D-[0-9A-F]{6}$/;
export const LINK_TYPES = ['affects', 'implements', 'conflicts'];

/** Trims a value to a string of at most `max` characters, or null if empty. */
export function clean(value, max) {
  if (value === undefined || value === null) return null;
  const text = String(value).trim();
  return text ? text.slice(0, max) : null;
}

/** "abc-1, ABC-2 x" -> ["ABC-1", "ABC-2"] (valid keys only, max 10). */
export function parseIssueKeys(value) {
  const keys = (clean(value, 1000) ?? '')
    .split(/[\s,;]+/)
    .map((k) => k.trim().toUpperCase())
    .filter((k) => ISSUE_KEY_RE.test(k));
  return [...new Set(keys)].slice(0, 10);
}

/** "Database, Backend" -> "database,backend" (max 8 tags of 40 chars). */
export function normaliseTags(value) {
  const tags = (clean(value, 600) ?? '')
    .split(',')
    .map((t) => t.trim().toLowerCase().replace(/[^a-z0-9 _-]/g, '').slice(0, 40))
    .filter(Boolean);
  const unique = [...new Set(tags)].slice(0, 8);
  return unique.length ? unique.join(',') : null;
}

/** Only keep https links, so the register never stores javascript: or other schemes. */
export function cleanUrl(value) {
  const url = clean(value, 1024);
  return url && /^https:\/\//i.test(url) ? url : null;
}

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'was', 'were', 'why', 'did', 'does', 'what', 'which', 'when', 'who',
  'how', 'our', 'you', 'with', 'from', 'that', 'this', 'have', 'has', 'had', 'not', 'use', 'used',
  'using', 'decide', 'decided', 'decision', 'decisions', 'choose', 'chose', 'chosen', 'about', 'into',
  'over', 'instead', 'they', 'them', 'there', 'their', 'can', 'should', 'would', 'will', 'any',
  'we', 'us', 'is', 'it', 'to', 'of', 'in', 'on', 'an', 'be', 'do', 'or', 'by', 'at', 'as', 'so',
  'if', 'me', 'my', 'no', 'up',
  // Generic work-item words that would match almost any decision.
  'implement', 'add', 'update', 'fix', 'create', 'new', 'task', 'bug', 'story', 'improve',
  'change', 'make', 'work', 'item', 'issue', 'support',
]);

/** Free-text question -> up to 6 lowercase search terms. */
export function extractTerms(query) {
  const words = (clean(query, 300) ?? '')
    .toLowerCase()
    .split(/[^a-z0-9.+#-]+/)
    .map((w) => w.replace(/^[.-]+|[.-]+$/g, ''))
    .filter((w) => w.length >= 2 && !STOPWORDS.has(w));
  return [...new Set(words)].slice(0, 6);
}
