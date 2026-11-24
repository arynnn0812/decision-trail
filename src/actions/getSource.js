/**
 * Rovo action: get-source (GET).
 * Gives the agent the text of the page or work item to extract decisions from.
 */
import { getSourceFromContext, describeContext } from '../lib/context';
import { readConfluencePage, readJiraIssue } from '../lib/atlassian';
import { clean, ISSUE_KEY_RE, PAGE_ID_RE } from '../lib/validate';
import { truncate } from '../lib/text';

// Keep the response small enough for the agent to reason over comfortably.
const MAX_TEXT = 30000;

export async function getSource(payload, context) {
  // Day-1 test: log what context Rovo actually sends (keys and ids only).
  console.log(`get-source context: ${describeContext(payload, context)}`);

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
    return { ...source, text, truncated, spaceKey: target.spaceKey ?? null };
  } catch (error) {
    console.error('get-source failed', error);
    return { error: `I couldn't read that ${target.type === 'jira' ? 'work item' : 'page'}: ${error.message}` };
  }
}
