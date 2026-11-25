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
import { getOpenFlagsForIssue } from '../db/drift';
import { toAgentResult } from '../lib/format';
import { checkAccess, sourcesOf } from '../lib/visibility';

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
    const [linked, flags] = await Promise.all([getDecisionsForIssue(item.key), getOpenFlagsForIssue(item.key)]);
    const linkedIds = new Set(linked.map((row) => row.id));

    // Terms from the summary, labels and components; top up from the description.
    let terms = extractTerms([item.summary, ...item.labels, ...item.components].join(' '));
    if (terms.length < 3) {
      terms = [...new Set([...terms, ...extractTerms(item.description)])].slice(0, 6);
    }

    const searched = terms.length
      ? (await searchDecisions({ terms, projectKey: null, limit: 20 })).filter(
          // Only decisions still in force can affect new work.
          (row) =>
            (row.status === 'accepted' || row.status === 'proposed') &&
            !linkedIds.has(row.id) &&
            !flags.some((f) => f.decisionId === row.id) &&
            row.score >= MIN_SCORE
        )
      : [];

    // Only show decisions whose source page or work item the user can open.
    const access = await checkAccess({ sources: sourcesOf([...linked, ...flags, ...searched]) });
    const visibleLinked = linked.filter(access.canSeeDecision);
    const candidates = searched.filter(access.canSeeDecision).slice(0, 5);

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
      linked: visibleLinked.map(toAgentResult),
      ...(visibleLinked.length < linked.length
        ? { hiddenLinkedCount: linked.length - visibleLinked.length }
        : {}),
      // Raised automatically by keyword matching; the agent must judge them.
      driftFlags: flags
        .filter((f) => !linkedIds.has(f.decisionId) && access.canSeeDecision(f))
        .map((f) => ({
          ref: f.ref,
          title: f.title,
          kind: f.kind,
          rejectedOptionsMentioned: f.rejected,
          sharedTopics: f.topic,
        })),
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
