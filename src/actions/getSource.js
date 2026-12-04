/**
 * Rovo action: get-source (GET).
 * Gives the agent the text of the page or work item to extract decisions from,
 * plus the decisions already recorded from it, so the agent doesn't offer to
 * save them again.
 */
import { getSourceFromContext } from '../lib/context';
import { readConfluencePage, readJiraIssue } from '../lib/atlassian';
import { clean, ISSUE_KEY_RE, PAGE_ID_RE } from '../lib/validate';
import { truncate } from '../lib/text';
import { getDecisionsForSource } from '../db/decisions';

// Keep the response small enough for the agent to reason over comfortably.
const MAX_TEXT = 30000;

/**
 * Decisions already captured from this source. The user has just been able to
 * read the source, so they may see what was captured from it. If the lookup
 * fails we return null and the save step still refuses duplicates.
 */
async function alreadyRecorded(sourceType, sourceId) {
  try {
    const rows = await getDecisionsForSource(sourceType, sourceId);
    return rows.map((d) => ({
      ref: d.ref,
      title: d.title,
      status: d.status,
      replacedBy: d.superseded_by_ref ?? null,
    }));
  } catch (error) {
    console.error('get-source: could not list recorded decisions', error);
    return null;
  }
}

export async function getSource(payload) {
  const fromContext = getSourceFromContext(payload);
  const requested = clean(payload?.sourceKey, 64);

  let target = fromContext;
  if (requested) {
    const upper = requested.toUpperCase();
    if (ISSUE_KEY_RE.test(upper)) {
      target = { type: 'jira', id: upper, url: null };
    } else if (PAGE_ID_RE.test(requested)) {
      target = { type: 'confluence', id: requested, url: null };
    } else {
      return {
        error: 'sourceKey must be a Jira work item key like ABC-123 or a numeric Confluence page ID.',
      };
    }
  }

  if (!target) {
    return {
      error:
        'There is no page or work item in this conversation. Open a Confluence page or Jira work item, or tell me its key or page ID.',
    };
  }

  try {
    const source =
      target.type === 'confluence'
        ? await readConfluencePage(target.id, target.url)
        : await readJiraIssue(target.id, target.url);
    const { text, truncated } = truncate(source.text, MAX_TEXT);
    const recorded = await alreadyRecorded(source.sourceType, source.sourceId);
    return { ...source, text, truncated, spaceKey: target.spaceKey ?? null, alreadyRecorded: recorded };
  } catch (error) {
    console.error('get-source failed', error);
    return { error: `I couldn't read that ${target.type === 'jira' ? 'work item' : 'page'}: ${error.message}` };
  }
}
