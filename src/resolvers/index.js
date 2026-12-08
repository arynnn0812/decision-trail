/**
 * Backend for the UI Kit screens. The page or work item is always read from
 * the resolver context (set by Atlassian), never from the frontend payload.
 *
 * Permissions: every screen shows a decision only if the user can see the
 * page or work item it was captured from, and shows work items (links,
 * drift flags, history) only if the user can open them. See lib/visibility.
 */
import Resolver from '@forge/resolver';
import {
  findByRef, getDecisionsForIssue, getDecisionsForSource, getEvents, getLinks, getReplaced,
  linkIssues, listAllLinks, listDecisions, listRecentDecisions, matchesTerms, recordEvent,
  setStatus, STATUSES, supersede, unlinkIssue,
} from '../db/decisions';
import {
  getOpenFlagsForDecision, getOpenFlagsForIssue, listOpenFlagDetails, setFlagStatus,
} from '../db/drift';
import { checkIssueForDrift } from '../drift/check';
import { canEditIssue, canEditSource } from '../lib/atlassian';
import { clean, extractTerms, ISSUE_KEY_RE, REF_RE } from '../lib/validate';
import { checkAccess, sourcesOf } from '../lib/visibility';

const resolver = new Resolver();

// Register filter -> statuses shown. "current" is the default view.
const STATUS_FILTERS = {
  current: ['accepted', 'proposed'],
  accepted: ['accepted'],
  proposed: ['proposed'],
  superseded: ['superseded'],
  rejected: ['rejected'],
  all: [],
};
const SETTABLE_STATUSES = ['accepted', 'proposed', 'rejected'];
const SUPERSEDE_REASONS = ['superseded', 'duplicate'];
const NOT_FOUND = "That decision doesn't exist, or it comes from a page or work item you can't open.";

// History entries whose detail starts with a work item key.
const EVENTS_NAMING_ISSUES = new Set(['linked', 'unlinked', 'drift-dismissed']);
const LEADING_KEY_RE = /^([A-Z][A-Z0-9_]+-\d+)/;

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
    supersededBy: row.superseded_by_ref ?? null,
    linkCount: row.link_count ?? null,
    driftCount: row.drift_count ?? null,
  };
}

/** A drift flag as the UI shows it. */
function toDriftCard(flag) {
  return {
    issueKey: flag.issueKey,
    ref: flag.ref,
    title: flag.title,
    decisionText: flag.decisionText ?? null,
    kind: flag.kind,
    topic: flag.topic,
    rejected: flag.rejected,
  };
}

function issueKeyFrom(context) {
  const key = context?.extension?.issue?.key;
  return key ? String(key).toUpperCase() : null;
}

/** A work item key sent by the register (which has no work item context). */
function issueKeyFromPayload(payload) {
  const key = clean(payload?.issueKey, 32)?.toUpperCase();
  return key && ISSUE_KEY_RE.test(key) ? key : null;
}

function refFrom(value) {
  const ref = clean(value, 16)?.toUpperCase();
  return ref && REF_RE.test(ref) ? ref : null;
}

function countBy(rows, key) {
  const counts = new Map();
  for (const row of rows) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1);
  return counts;
}

/** The decision with this ref, or null if it doesn't exist or the user can't see its source. */
async function visibleDecision(ref) {
  const decision = ref ? await findByRef(ref) : null;
  if (!decision) return null;
  const access = await checkAccess({ sources: sourcesOf([decision]) });
  return access.canSeeDecision(decision) ? decision : null;
}

// ---------------------------------------------------------------------------
// Confluence byline and Jira work item sidebar
// ---------------------------------------------------------------------------

// The user is on this page, so they can see every decision captured from it.
resolver.define('getPageDecisions', async ({ context }) => {
  const contentId = context?.extension?.content?.id;
  if (!contentId) return { decisions: [] };
  const rows = await getDecisionsForSource('confluence', String(contentId));
  // Current decisions first; superseded and rejected ones after them.
  const rank = (r) => (r.status === 'accepted' || r.status === 'proposed' ? 0 : 1);
  return { decisions: [...rows].sort((a, b) => rank(a) - rank(b)).map(toCard) };
});

resolver.define('getIssueDecisions', async ({ context }) => {
  const issueKey = issueKeyFrom(context);
  if (!issueKey) return { decisions: [], options: [], drift: [], hiddenCount: 0 };
  const [rows, recent, flags] = await Promise.all([
    getDecisionsForIssue(issueKey),
    listRecentDecisions(50),
    getOpenFlagsForIssue(issueKey),
  ]);
  const access = await checkAccess({ sources: sourcesOf([...rows, ...recent, ...flags]) });
  const visibleRows = rows.filter(access.canSeeDecision);
  const linkedIds = new Set(rows.map((r) => r.id));
  return {
    decisions: visibleRows.map(toCard),
    // Linked decisions whose source this user can't open: counted, not shown.
    hiddenCount: rows.length - visibleRows.length,
    drift: flags.filter((f) => !linkedIds.has(f.decisionId) && access.canSeeDecision(f)).map(toDriftCard),
    // Picker choices: current decisions not yet on this work item.
    options: recent
      .filter((r) => !linkedIds.has(r.id) && access.canSeeDecision(r))
      .map((r) => ({ label: `${r.ref} · ${r.title}`, value: r.ref })),
  };
});

resolver.define('linkDecision', async ({ payload, context }) => {
  const issueKey = issueKeyFrom(context);
  const ref = refFrom(payload?.ref);
  if (!issueKey || !ref) return { ok: false, error: 'Choose a decision to link.' };
  if (!(await canEditIssue(issueKey))) {
    return { ok: false, error: `You need permission to edit ${issueKey} to link decisions.` };
  }
  const decision = await visibleDecision(ref);
  if (!decision) return { ok: false, error: NOT_FOUND };
  await linkIssues(decision.id, [issueKey], 'affects', context?.accountId ?? null);
  return { ok: true };
});

resolver.define('unlinkDecision', async ({ payload, context }) => {
  const issueKey = issueKeyFrom(context);
  const ref = refFrom(payload?.ref);
  if (!issueKey || !ref) return { ok: false, error: 'Nothing to unlink.' };
  if (!(await canEditIssue(issueKey))) {
    return { ok: false, error: `You need permission to edit ${issueKey} to unlink decisions.` };
  }
  const decision = await visibleDecision(ref);
  if (!decision) return { ok: false, error: NOT_FOUND };
  await unlinkIssue(decision.id, issueKey, context?.accountId ?? null);
  return { ok: true };
});

// Drift: run the check now (also covers work items created before the app).
resolver.define('checkDrift', async ({ context }) => {
  const issueKey = issueKeyFrom(context);
  if (!issueKey) return { ok: false, error: 'Open a work item first.' };
  try {
    const flags = await checkIssueForDrift(issueKey);
    const access = await checkAccess({ sources: sourcesOf(flags) });
    return { ok: true, count: flags.filter(access.canSeeDecision).length };
  } catch (error) {
    console.error(`checkDrift failed for ${issueKey}`, error);
    return { ok: false, error: `Couldn't check ${issueKey}: ${error.message}` };
  }
});

/** Shared guard for acting on a drift flag shown on this work item. */
async function driftTarget(payload, context) {
  // In the sidebar the work item comes from the context; in the register it is sent.
  const issueKey = issueKeyFrom(context) ?? issueKeyFromPayload(payload);
  const ref = refFrom(payload?.ref);
  if (!issueKey || !ref) return { error: 'Nothing to update.' };
  if (!(await canEditIssue(issueKey))) {
    return { error: `You need permission to edit ${issueKey} to change its decisions.` };
  }
  const decision = await visibleDecision(ref);
  if (!decision) return { error: NOT_FOUND };
  return { issueKey, decision, actor: context?.accountId ?? null };
}

resolver.define('linkDrift', async ({ payload, context }) => {
  const target = await driftTarget(payload, context);
  if (target.error) return { ok: false, error: target.error };
  const linkType = payload?.linkType === 'conflicts' ? 'conflicts' : 'affects';
  await linkIssues(target.decision.id, [target.issueKey], linkType, target.actor);
  await setFlagStatus(target.issueKey, target.decision.id, 'linked');
  return { ok: true };
});

resolver.define('dismissDrift', async ({ payload, context }) => {
  const target = await driftTarget(payload, context);
  if (target.error) return { ok: false, error: target.error };
  await setFlagStatus(target.issueKey, target.decision.id, 'dismissed');
  await recordEvent(target.decision.id, 'drift-dismissed', target.issueKey, target.actor);
  return { ok: true };
});

// ---------------------------------------------------------------------------
// Decision Register (global page in Jira and Confluence)
// ---------------------------------------------------------------------------

resolver.define('getRegister', async ({ payload, context }) => {
  const filter = STATUS_FILTERS[payload?.status] ? payload.status : 'current';
  const terms = extractTerms(clean(payload?.q, 200) ?? '');
  const [all, links, flags] = await Promise.all([listDecisions(), listAllLinks(), listOpenFlagDetails()]);

  // One access check covers the decisions' sources and every work item counted.
  const access = await checkAccess({
    sources: sourcesOf([...all, ...flags]),
    issueKeys: [...links.map((l) => l.issue_key), ...flags.map((f) => f.issueKey)],
  });
  const visible = all.filter(access.canSeeDecision);
  const visibleIds = new Set(visible.map((row) => row.id));
  const visibleLinks = links.filter((l) => visibleIds.has(l.decision_id) && access.canSeeIssue(l.issue_key));
  // Open flags on accepted decisions, where the user can see both sides.
  const visibleFlags = flags.filter((f) => access.canSeeIssue(f.issueKey) && access.canSeeDecision(f));
  const linkCounts = countBy(visibleLinks, 'decision_id');
  const driftCounts = countBy(visibleFlags.map((f) => ({ decision_id: f.decisionId })), 'decision_id');

  // Counts are of what this user can see, across all statuses.
  const counts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const row of visible) counts[row.status] = (counts[row.status] ?? 0) + 1;

  const siteUrl = context?.siteUrl ?? '';
  // "Needs attention": conflicts first, then related work, newest first within each.
  const attention = [...visibleFlags]
    .sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'conflict' ? -1 : 1))
    .slice(0, 50)
    .map((f) => ({
      ...toDriftCard(f),
      issueSummary: access.issueSummary(f.issueKey),
      url: siteUrl ? `${siteUrl}/browse/${f.issueKey}` : null,
    }));

  const statuses = STATUS_FILTERS[filter];
  const shown = visible.filter((row) => (!statuses.length || statuses.includes(row.status)) && matchesTerms(row, terms));
  return {
    filter,
    counts,
    stats: {
      current: (counts.accepted ?? 0) + (counts.proposed ?? 0),
      flaggedWorkItems: new Set(visibleFlags.map((f) => f.issueKey)).size,
      linkedWorkItems: new Set(visibleLinks.map((l) => l.issue_key)).size,
      superseded: counts.superseded ?? 0,
    },
    attention,
    decisions: shown.map((row) =>
      toCard({ ...row, link_count: linkCounts.get(row.id) ?? 0, drift_count: driftCounts.get(row.id) ?? 0 })
    ),
  };
});

resolver.define('getDecision', async ({ payload, context }) => {
  const ref = refFrom(payload?.ref);
  const decision = ref ? await findByRef(ref) : null;
  if (!decision) return { ok: false, error: NOT_FOUND };

  const [links, events, replaced, current, flags] = await Promise.all([
    getLinks(decision.id),
    getEvents(decision.id),
    getReplaced(decision.id),
    listRecentDecisions(100),
    getOpenFlagsForDecision(decision.id),
  ]);
  const eventKey = (e) => (EVENTS_NAMING_ISSUES.has(e.event) ? LEADING_KEY_RE.exec(e.detail ?? '')?.[1] : null);

  const access = await checkAccess({
    sources: sourcesOf([decision, ...replaced, ...current]),
    issueKeys: [...links.map((l) => l.issue_key), ...flags.map((f) => f.issueKey), ...events.map(eventKey).filter(Boolean)],
  });
  if (!access.canSeeDecision(decision)) return { ok: false, error: NOT_FOUND };

  const visibleLinks = links.filter((l) => access.canSeeIssue(l.issue_key));
  const siteUrl = context?.siteUrl ?? '';
  return {
    ok: true,
    decision: {
      ...toCard(decision),
      decision: decision.decision,
      rationale: decision.rationale,
      alternatives: decision.alternatives,
      owner: decision.owner_name,
      tags: decision.tags ? decision.tags.split(',').map((t) => t.trim()).filter(Boolean).join(', ') : null,
      createdAt: decision.created_at,
      updatedAt: decision.updated_at,
    },
    links: visibleLinks.map((l) => ({
      issueKey: l.issue_key,
      linkType: l.link_type,
      url: siteUrl ? `${siteUrl}/browse/${l.issue_key}` : null,
    })),
    hiddenLinks: links.length - visibleLinks.length,
    drift: flags
      .filter((f) => access.canSeeIssue(f.issueKey))
      .map((f) => ({ ...toDriftCard(f), url: siteUrl ? `${siteUrl}/browse/${f.issueKey}` : null })),
    events: events
      .filter((e) => {
        const key = eventKey(e);
        return !key || access.canSeeIssue(key);
      })
      .map((e) => ({ event: e.event, detail: e.detail, at: e.created_at })),
    replaces: replaced.filter(access.canSeeDecision).map((r) => ({ ref: r.ref, title: r.title })),
    // Choices for "superseded by / duplicate of": other current decisions this user can see.
    candidates: current
      .filter((r) => r.id !== decision.id && access.canSeeDecision(r))
      .map((r) => ({ label: `${r.ref} · ${r.title}`, value: r.ref })),
  };
});

const EDIT_DENIED =
  'Only people who can edit the page or work item this decision came from can change it.';

resolver.define('setDecisionStatus', async ({ payload, context }) => {
  const ref = refFrom(payload?.ref);
  const status = clean(payload?.status, 20)?.toLowerCase();
  if (!ref || !SETTABLE_STATUSES.includes(status)) return { ok: false, error: 'Choose a valid status.' };
  const decision = await visibleDecision(ref);
  if (!decision) return { ok: false, error: NOT_FOUND };
  if (decision.status === status) return { ok: true };
  if (!(await canEditSource(decision.source_type, decision.source_id))) return { ok: false, error: EDIT_DENIED };
  // Changing a superseded decision's status removes its "replaced by" link,
  // so it must be confirmed explicitly.
  if (decision.status === 'superseded' && payload?.confirmRestore !== true) {
    return {
      ok: false,
      needsConfirm: true,
      error: `${ref} was replaced by ${decision.superseded_by_ref ?? 'another decision'}. Confirm to restore it.`,
    };
  }
  await setStatus(decision.id, status, context?.accountId ?? null);
  return { ok: true };
});

resolver.define('supersedeDecision', async ({ payload, context }) => {
  const ref = refFrom(payload?.ref);
  const byRef = refFrom(payload?.byRef);
  const reason = SUPERSEDE_REASONS.includes(payload?.reason) ? payload.reason : 'superseded';
  if (!ref || !byRef) return { ok: false, error: 'Choose the decision that replaces this one.' };
  if (ref === byRef) return { ok: false, error: 'A decision cannot replace itself.' };

  const [oldDecision, newDecision] = await Promise.all([findByRef(ref), findByRef(byRef)]);
  if (!oldDecision || !newDecision) return { ok: false, error: NOT_FOUND };
  const access = await checkAccess({ sources: sourcesOf([oldDecision, newDecision]) });
  if (!access.canSeeDecision(oldDecision) || !access.canSeeDecision(newDecision)) {
    return { ok: false, error: NOT_FOUND };
  }
  if (!(await canEditSource(oldDecision.source_type, oldDecision.source_id))) {
    return { ok: false, error: EDIT_DENIED };
  }
  // Only a current decision can replace another, which also rules out loops.
  if (newDecision.status === 'superseded' || newDecision.status === 'rejected') {
    return { ok: false, error: `${byRef} is ${newDecision.status}. Choose a current decision instead.` };
  }

  await supersede(oldDecision.id, newDecision, reason, context?.accountId ?? null);
  return { ok: true };
});

export const uiResolver = resolver.getDefinitions();
