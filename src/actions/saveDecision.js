/**
 * Rovo action: save-decision (CREATE).
 * Stores one confirmed decision. The page or work item comes from the
 * deterministic context when available; otherwise from the validated
 * sourceKey input. Its title and link are then read as the user, which also
 * proves the user can see the source.
 */
import { getSourceFromContext, getAccountId } from '../lib/context';
import {
  clean, normaliseTags, parseIssueKeys,
  DATE_RE, ISSUE_KEY_RE, PAGE_ID_RE, SAVE_STATUSES,
} from '../lib/validate';
import { fingerprint, findByFingerprint, insertDecision, linkIssues } from '../db/decisions';
import { canSeeIssue, getSourceMeta } from '../lib/atlassian';

/** "ABC-123" -> Jira source, "98765" -> Confluence page, anything else -> null. */
function sourceFromKey(value) {
  const key = clean(value, 64);
  if (!key) return null;
  if (ISSUE_KEY_RE.test(key.toUpperCase())) return { type: 'jira', id: key.toUpperCase(), url: null };
  if (PAGE_ID_RE.test(key)) return { type: 'confluence', id: key, url: null };
  return null;
}

export async function saveDecision(payload, context) {
  const title = clean(payload?.title, 255);
  const decision = clean(payload?.decision, 4000);
  if (!title || !decision) {
    return { saved: false, error: 'Both title and decision are required.' };
  }

  const source = getSourceFromContext(payload) ?? sourceFromKey(payload?.sourceKey);
  if (!source) {
    return {
      saved: false,
      error: 'I need to know where this decision came from. Call get-source first and pass its sourceId as sourceKey.',
    };
  }

  const statusInput = clean(payload?.status, 20)?.toLowerCase();
  const status = SAVE_STATUSES.includes(statusInput) ? statusInput : 'accepted';
  const decidedOnInput = clean(payload?.decidedOn, 10);
  const accountId = getAccountId(payload, context);

  try {
    const meta = await getSourceMeta(source);

    const fp = fingerprint(title, source.type, source.id);
    const existing = await findByFingerprint(fp);
    if (existing) {
      return {
        saved: false,
        duplicate: true,
        ref: existing.ref,
        message: `This decision is already recorded as ${existing.ref}.`,
      };
    }

    const { id, ref } = await insertDecision({
      title,
      decision,
      rationale: clean(payload?.rationale, 4000),
      alternatives: clean(payload?.alternatives, 2000),
      status,
      ownerName: clean(payload?.ownerName, 255),
      decidedOn: decidedOnInput && DATE_RE.test(decidedOnInput) ? decidedOnInput : null,
      sourceType: source.type,
      sourceId: source.id,
      sourceUrl: meta.url,
      sourceTitle: clean(meta.title, 255),
      projectKey: meta.projectKey,
      spaceKey: meta.spaceKey,
      tags: normaliseTags(payload?.tags),
      fingerprint: fp,
      createdBy: accountId,
    });

    // Only link work items the user can actually see.
    const requestedKeys = parseIssueKeys(payload?.affectedIssueKeys);
    const visibleKeys = [];
    for (const key of requestedKeys) {
      if (await canSeeIssue(key)) visibleKeys.push(key);
    }
    await linkIssues(id, visibleKeys, 'affects', accountId);

    const skipped = requestedKeys.filter((k) => !visibleKeys.includes(k));
    return {
      saved: true,
      ref,
      title,
      status,
      source: meta.title,
      linkedWorkItems: visibleKeys,
      ...(skipped.length ? { skippedWorkItems: skipped } : {}),
      message: `Saved as ${ref}.`,
    };
  } catch (error) {
    console.error('save-decision failed', error);
    return { saved: false, error: `Saving failed: ${error.message}` };
  }
}
