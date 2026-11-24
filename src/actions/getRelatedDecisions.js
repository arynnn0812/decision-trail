/**
 * Rovo action: get-related-decisions (GET).
 * For a Jira work item, returns:
 * - linked: decisions already linked to it (or captured from it)
 * - possiblyRelated: keyword matches from its summary, labels and components,
 *   which the agent then judges for real relevance.
 * Read-only, so it also works when the agent runs from an Automation rule.
 */
import { getSourceFromContext } from '../lib/context';
import { readIssueSummary } from '../lib/atlassian';
import { clean, extractTerms, ISSUE_KEY_RE } from '../lib/validate';
import { getDecisionsForIssue, searchDecisions } from '../db/decisions';
import { toAgentResult } from '../lib/format';

// A candidate needs at least a title or tag hit (or two body hits) to be shown.
const MIN_SCORE = 2;

function matchedTerms(row, terms) {
  const text = `${row.title} ${row.decision} ${row.rationale ?? ''} ${row.tags ?? ''}`.toLowerCase();
  return terms.filter((t) => text.includes(t));
}

export async function getRelatedDecisions(payload) {
  const requested = clean(payload?.issueKey, 64)?.toUpperCase();
  const fromContext = getSourceFromContext(payload);

  let issueKey = null;
  if (requested) {
    if (!ISSUE_KEY_RE.test(requested)) {
      return { error: 'issueKey must look like ABC-123.' };
    }
    issueKey = requested;
  } else if (fromContext?.type === 'jira') {
    issueKey = fromContext.id;
  }
  if (!issueKey) {
    return { error: 'Open a Jira work item, or tell me its key (like ABC-123).' };
  }

  try {
    const item = await readIssueSummary(issueKey);
    const linked = await getDecisionsForIssue(item.key);
    const linkedIds = new Set(linked.map((row) => row.id));

    // Terms from the summary, labels and components; top up from the description.
    let terms = extractTerms([item.summary, ...item.labels, ...item.components].join(' '));
    if (terms.length < 3) {
      terms = [...new Set([...terms, ...extractTerms(item.description)])].slice(0, 6);
    }

    const candidates = terms.length
      ? (await searchDecisions({ terms, projectKey: null, limit: 10 }))
          .filter((row) => !linkedIds.has(row.id) && row.score >= MIN_SCORE)
          .slice(0, 5)
      : [];

    return {
      workItem: {
        key: item.key,
        summary: item.summary,
        status: item.status,
        labels: item.labels,
        components: item.components,
        description: item.description,
        url: item.url,
      },
      linked: linked.map(toAgentResult),
      possiblyRelated: candidates.map((row) => ({
        ...toAgentResult(row),
        matchedTerms: matchedTerms(row, terms),
      })),
      searchedTerms: terms,
    };
  } catch (error) {
    console.error('get-related-decisions failed', error);
    return { error: `I couldn't check ${issueKey}: ${error.message}` };
  }
}
