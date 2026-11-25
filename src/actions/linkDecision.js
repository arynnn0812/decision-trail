/**
 * Rovo action: link-decision (UPDATE).
 * Links a recorded decision to a Jira work item. Rovo asks the user to
 * confirm UPDATE actions before they run; we also check the user may edit
 * the work item.
 */
import { getSourceFromContext, getAccountId } from '../lib/context';
import { canEditIssue } from '../lib/atlassian';
import { clean, ISSUE_KEY_RE, LINK_TYPES, REF_RE } from '../lib/validate';
import { findByRef, linkIssues } from '../db/decisions';
import { filterVisibleDecisions } from '../lib/visibility';

export async function linkDecision(payload, context) {
  const ref = clean(payload?.ref, 16)?.toUpperCase();
  if (!ref || !REF_RE.test(ref)) {
    return { linked: false, error: 'ref must be a decision reference like D-3F9A2C.' };
  }

  const fromContext = getSourceFromContext(payload);
  const requestedKey = clean(payload?.issueKey, 64)?.toUpperCase();
  const issueKey = requestedKey || (fromContext?.type === 'jira' ? fromContext.id : null);
  if (!issueKey || !ISSUE_KEY_RE.test(issueKey)) {
    return { linked: false, error: 'Tell me which work item to link to (like ABC-123).' };
  }

  const typeInput = clean(payload?.linkType, 20)?.toLowerCase();
  const linkType = LINK_TYPES.includes(typeInput) ? typeInput : 'affects';

  try {
    const found = await findByRef(ref);
    // A decision from a source the user can't open is treated as not found.
    const [decision] = found ? await filterVisibleDecisions([found]) : [];
    if (!decision) {
      return { linked: false, error: `There is no recorded decision ${ref} that you can access.` };
    }
    if (!(await canEditIssue(issueKey))) {
      return { linked: false, error: `You don't have permission to edit ${issueKey}, so I can't link it.` };
    }
    await linkIssues(decision.id, [issueKey], linkType, getAccountId(payload, context));
    return {
      linked: true,
      ref,
      title: decision.title,
      issueKey,
      linkType,
      message: `Linked ${ref} to ${issueKey} as "${linkType}".`,
    };
  } catch (error) {
    console.error('link-decision failed', error);
    return { linked: false, error: `Linking failed: ${error.message}` };
  }
}
