/**
 * Runs the drift matcher for one Jira work item and stores the result:
 * new or refreshed flags are saved as open, flags that no longer match are
 * removed, and decisions already linked to the work item are skipped
 * (someone has already looked at those).
 */
import { readIssueSummary } from '../lib/atlassian';
import { findDrift } from '../lib/drift';
import {
  clearStaleFlags, getOpenFlagsForIssue, linkedDecisionIds, listAcceptedForDrift, upsertFlag,
} from '../db/drift';

export async function checkIssueForDrift(issueKey, { asApp = false } = {}) {
  const item = await readIssueSummary(issueKey, { asApp });
  const [decisions, linked] = await Promise.all([listAcceptedForDrift(), linkedDecisionIds(item.key)]);
  const candidates = decisions.filter((d) => !linked.has(d.id));
  const flags = findDrift(item, candidates);

  for (const flag of flags) await upsertFlag(item.key, flag);
  await clearStaleFlags(item.key, flags.map((f) => f.decisionId));

  return getOpenFlagsForIssue(item.key);
}
