/**
 * Jira event trigger: when a work item is created, or its summary,
 * description, labels or components change, check it against accepted
 * decisions. Other edits (status, assignee, comments...) are ignored.
 */
import { checkIssueForDrift } from './check';

const WATCHED_FIELDS = new Set(['summary', 'description', 'labels', 'component', 'components']);

function touchesWatchedField(event) {
  const items = event?.changelog?.items;
  if (!Array.isArray(items)) return true; // no changelog: check to be safe
  return items.some((i) =>
    WATCHED_FIELDS.has(String(i.fieldId ?? '').toLowerCase()) || WATCHED_FIELDS.has(String(i.field ?? '').toLowerCase())
  );
}

export async function onIssueEvent(event) {
  const issueKey = event?.issue?.key;
  if (!issueKey) return;
  if (event.eventType === 'avi:jira:updated:issue' && !touchesWatchedField(event)) return;

  try {
    const flags = await checkIssueForDrift(issueKey, { asApp: true });
    if (flags.length) {
      console.log(`drift check ${issueKey}: ${flags.map((f) => `${f.ref} (${f.kind})`).join(', ')}`);
    }
  } catch (error) {
    console.error(`drift check failed for ${issueKey}`, error);
  }
}
