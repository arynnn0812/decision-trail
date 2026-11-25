/**
 * Status shown on the collapsed "Decision Trail" header in the Jira sidebar
 * (jira:issueContext dynamicProperties), so drift is visible without opening
 * the panel:
 * - "May conflict" when the work item may go against an accepted decision
 * - "N related" when it overlaps decisions without a conflict
 * - otherwise the number of linked decisions, or nothing
 * Counts only decisions whose source page or work item the user can open.
 */
import { getDecisionsForIssue } from '../db/decisions';
import { getOpenFlagsForIssue } from '../db/drift';
import { ISSUE_KEY_RE } from '../lib/validate';
import { checkAccess, sourcesOf } from '../lib/visibility';

export async function issueContextStatus(payload) {
  const issueKey = String(payload?.extension?.issue?.key ?? '').toUpperCase();
  if (!ISSUE_KEY_RE.test(issueKey)) return {};
  try {
    const [flags, allDecisions] = await Promise.all([getOpenFlagsForIssue(issueKey), getDecisionsForIssue(issueKey)]);
    if (!flags.length && !allDecisions.length) return {};

    // Count only decisions whose source this user can open.
    const access = await checkAccess({ sources: sourcesOf([...flags, ...allDecisions]) });
    const decisions = allDecisions.filter(access.canSeeDecision);
    const linkedIds = new Set(allDecisions.map((d) => d.id));
    const open = flags.filter((f) => !linkedIds.has(f.decisionId) && access.canSeeDecision(f));

    if (open.some((f) => f.kind === 'conflict')) {
      return { status: { type: 'lozenge', value: { label: 'May conflict', type: 'moved' } } };
    }
    if (open.length) {
      return { status: { type: 'lozenge', value: { label: `${open.length} related`, type: 'inprogress' } } };
    }
    if (decisions.length) {
      return { status: { type: 'badge', value: { label: String(decisions.length) } } };
    }
    return {};
  } catch (error) {
    console.error(`issue context status failed for ${issueKey}`, error);
    return {};
  }
}
