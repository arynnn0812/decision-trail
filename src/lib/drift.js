/**
 * Drift matcher: compares a Jira work item with accepted decisions and says
 * which decisions it may go against or relate to. Pure keyword logic, no AI:
 * it only raises a flag. The Rovo agent (or a person) makes the judgement.
 *
 * A "conflict" flag means the work item mentions an option the decision chose
 * against (from its alternatives, or "instead of X" / "rather than X"), and
 * shares at least one topic word with it. A "related" flag means a strong
 * topic overlap without a rejected option.
 */
import { tokens } from './similarity';

// Words too common in work items to mean anything on their own.
const GENERIC = new Set([
  'add', 'added', 'adding', 'allow', 'also', 'app', 'apps', 'bug', 'can', 'change', 'changes',
  'check', 'create', 'decide', 'decided', 'decision', 'done', 'each', 'enable', 'ensure', 'epic',
  'feature', 'fix', 'fixed', 'get', 'have', 'implement', 'improve', 'issue', 'item', 'make',
  'managed', 'more', 'move', 'need', 'needs', 'new', 'now', 'one', 'only', 'other', 'per', 'self',
  'service', 'services', 'set', 'should', 'some', 'story', 'support', 'system', 'task', 'team',
  'test', 'tests', 'them', 'then', 'there', 'they', 'too', 'two', 'update', 'used', 'user', 'users',
  'want', 'way', 'what', 'when', 'which', 'who', 'why', 'work', 'would', 'you', 'your',
]);

const MAX_FLAGS = 5;

/** Light plural folding so "payment" matches "payments" (applied to both sides). */
function stem(t) {
  if (t.length > 4 && t.endsWith('ies')) return `${t.slice(0, -3)}y`;
  if (t.length > 4 && t.endsWith('s') && !t.endsWith('ss')) return t.slice(0, -1);
  return t;
}

function meaningful(set) {
  return new Set([...set].filter((t) => !GENERIC.has(t) && !/^\d+$/.test(t)).map(stem));
}

/** Option names from an alternatives field: "MySQL (less familiar); EC2" -> ["MySQL", "EC2"]. */
export function optionNames(alternatives) {
  if (!alternatives) return [];
  return String(alternatives)
    .split(/[\n;,/]|\s+or\s+|\s+vs\.?\s+/i)
    .map((part) => part.replace(/[([].*$/, '').split(/\s[-–—:]\s|:\s/)[0].trim())
    .filter(Boolean)
    .map((part) => part.split(/\s+/).slice(0, 3).join(' '));
}

/** Phrases after "instead of" / "rather than" in decision text. */
export function rejectedPhrases(text) {
  const found = [];
  const re = /\b(?:instead of|rather than)\s+([a-z0-9+#. -]{2,40})/gi;
  let match;
  while ((match = re.exec(text ?? '')) !== null) {
    found.push(match[1].split(/\s+/).slice(0, 3).join(' '));
  }
  return found;
}

/** Removes the "instead of X" parts so X is not counted as the chosen topic. */
function chosenText(text) {
  return String(text ?? '').replace(/\b(?:instead of|rather than)\s+[a-z0-9+#. -]{2,40}/gi, ' ');
}

/** Pre-computes the word sets for one decision. */
export function decisionProfile(decision) {
  const rejectedText = [
    ...optionNames(decision.alternatives),
    ...rejectedPhrases(`${decision.title} ${decision.decision} ${decision.rationale ?? ''}`),
  ].join(' ');
  const chosenTopic = meaningful(tokens(`${chosenText(decision.title)} ${decision.tags ?? ''}`));
  const chosenBody = meaningful(tokens(chosenText(decision.decision)));
  const rejected = new Set(
    [...meaningful(tokens(rejectedText))].filter((t) => !chosenTopic.has(t) && !chosenBody.has(t))
  );
  for (const t of rejected) {
    chosenTopic.delete(t);
    chosenBody.delete(t);
  }
  for (const t of chosenTopic) chosenBody.delete(t);
  return { topic: chosenTopic, body: chosenBody, rejected };
}

/**
 * Words of a work item (summary, description, labels, components) as a map
 * from folded form to the word as written, so reasons quote the work item.
 */
export function workItemTokens(item) {
  const raw = tokens([item.summary, item.description, ...(item.labels ?? []), ...(item.components ?? [])].join(' '));
  const map = new Map();
  for (const word of raw) {
    if (GENERIC.has(word) || /^\d+$/.test(word)) continue;
    const key = stem(word);
    if (!map.has(key)) map.set(key, word);
  }
  return map;
}

function hits(itemTokens, set) {
  return [...set].filter((t) => itemTokens.has(t)).map((t) => itemTokens.get(t));
}

/**
 * Returns up to five flags, strongest first:
 * { decisionId, kind: 'conflict' | 'related', score, topic: [...], rejected: [...] }
 */
export function findDrift(item, decisions) {
  const itemTokens = workItemTokens(item);
  const flags = [];
  for (const decision of decisions) {
    const profile = decisionProfile(decision);
    const topic = hits(itemTokens, profile.topic);
    const body = hits(itemTokens, profile.body);
    const rejected = hits(itemTokens, profile.rejected);
    const shared = [...topic, ...body];

    let kind = null;
    if (rejected.length && shared.length) kind = 'conflict';
    else if (topic.length >= 2 || (topic.length >= 1 && body.length >= 2)) kind = 'related';
    if (!kind) continue;

    flags.push({
      decisionId: decision.id,
      kind,
      score: 3 * topic.length + body.length + 4 * rejected.length,
      topic: shared.slice(0, 8),
      rejected: rejected.slice(0, 5),
    });
  }
  flags.sort((a, b) => (a.kind === b.kind ? b.score - a.score : a.kind === 'conflict' ? -1 : 1));
  return flags.slice(0, MAX_FLAGS);
}
