/**
 * Backend for the UI Kit screens. The page or work item is always read from
 * the resolver context (set by Atlassian), never from the frontend payload.
 */
import Resolver from '@forge/resolver';
import {
  findByRef, getDecisionsForIssue, getDecisionsForSource, linkIssues, listRecentDecisions, unlinkIssue,
} from '../db/decisions';
import { canEditIssue } from '../lib/atlassian';
import { clean, REF_RE } from '../lib/validate';

const resolver = new Resolver();

function toCard(row) {
  return {
    id: row.id,
    ref: row.ref,
    title: row.title,
    status: row.status,
    decidedOn: row.decided_on,
    sourceType: row.source_type,
    sourceUrl: row.source_url,
    sourceTitle: row.source_title,
    linkType: row.link_type ?? null,
  };
}

function issueKeyFrom(context) {
  const key = context?.extension?.issue?.key;
  return key ? String(key).toUpperCase() : null;
}

resolver.define('getPageDecisions', async ({ context }) => {
  const contentId = context?.extension?.content?.id;
  if (!contentId) return { decisions: [] };
  const rows = await getDecisionsForSource('confluence', String(contentId));
  return { decisions: rows.map(toCard) };
});

resolver.define('getIssueDecisions', async ({ context }) => {
  const issueKey = issueKeyFrom(context);
  if (!issueKey) return { decisions: [], options: [] };
  const rows = await getDecisionsForIssue(issueKey);
  const linkedIds = new Set(rows.map((r) => r.id));
  const recent = await listRecentDecisions(50);
  return {
    decisions: rows.map(toCard),
    // Picker choices: current decisions not yet on this work item.
    options: recent
      .filter((r) => !linkedIds.has(r.id))
      .map((r) => ({ label: `${r.ref} · ${r.title}`, value: r.ref })),
  };
});

resolver.define('linkDecision', async ({ payload, context }) => {
  const issueKey = issueKeyFrom(context);
  const ref = clean(payload?.ref, 16)?.toUpperCase();
  if (!issueKey || !ref || !REF_RE.test(ref)) return { ok: false, error: 'Choose a decision to link.' };
  if (!(await canEditIssue(issueKey))) {
    return { ok: false, error: `You need permission to edit ${issueKey} to link decisions.` };
  }
  const decision = await findByRef(ref);
  if (!decision) return { ok: false, error: `Decision ${ref} no longer exists.` };
  await linkIssues(decision.id, [issueKey], 'affects', context?.accountId ?? null);
  return { ok: true };
});

resolver.define('unlinkDecision', async ({ payload, context }) => {
  const issueKey = issueKeyFrom(context);
  const ref = clean(payload?.ref, 16)?.toUpperCase();
  if (!issueKey || !ref || !REF_RE.test(ref)) return { ok: false, error: 'Nothing to unlink.' };
  if (!(await canEditIssue(issueKey))) {
    return { ok: false, error: `You need permission to edit ${issueKey} to unlink decisions.` };
  }
  const decision = await findByRef(ref);
  if (!decision) return { ok: false, error: `Decision ${ref} no longer exists.` };
  await unlinkIssue(decision.id, issueKey);
  return { ok: true };
});

export const uiResolver = resolver.getDefinitions();
