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
import {
  fingerprint, findByFingerprint, getDecisionsForSource, insertDecision, linkIssues,
} from '../db/decisions';
import { canSeeIssue, getSourceMeta } from '../lib/atlassian';
import { isLikelyDuplicate } from '../lib/similarity';

/** "ABC-123" -> Jira source, "98765" -> Confluence page, anything else -> null. */
function sourceFromKey(value) {
  const key = clean(value, 64);
  if (!key) return null;
  if (ISSUE_KEY_RE.test(key.toUpperCase())) return { type: 'jira', id: key.toUpperCase(), url: null };
  if (PAGE_ID_RE.test(key)) return { type: 'confluence', id: key, url: null };
  return null;
}

/**
 * A decision from the same page or work item that says the same thing in
 * other words, or null. Current decisions are preferred; a match that was
 * already replaced points to the decision that replaced it.
 */
async function findSimilar(candidate, source) {
  const rows = await getDecisionsForSource(source.type, source.id);
  const matches = rows.filter((row) => isLikelyDuplicate(candidate, row));
  if (!matches.length) return null;
  const current = matches.find((row) => row.status !== 'superseded' && row.status !== 'rejected');
  if (current) return current;
  const replaced = matches.find((row) => row.superseded_by_ref);
  if (replaced) return { ref: replaced.superseded_by_ref, title: replaced.title };
  return matches[0];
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
      // If that record was replaced, point to the decision that replaced it.
      const current = existing.superseded_by_ref;
      return {
        saved: false,
        duplicate: true,
        ref: current ?? existing.ref,
        message: current
          ? `This was recorded as ${existing.ref}, which has been replaced by ${current}. Nothing was saved.`
          : `This decision is already recorded as ${existing.ref}. Nothing was saved.`,
      };
    }

    // Same decision in different words? Compare with what this source already holds.
    const similar = await findSimilar({ title, decision }, source);
    if (similar) {
      return {
        saved: false,
        duplicate: true,
        ref: similar.ref,
        message: `This looks like ${similar.ref} ("${similar.title}"), already recorded from this source. Nothing was saved.`,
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
