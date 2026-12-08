// Permission-aware reads: people only see decisions whose source page or work item they can open,
// and the app fails closed when the access check itself fails.
// The fake user can open Confluence page 111 and work items MOBL-1 and MOBL-2 only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './mocks/forge-sql.mjs';
import { site } from './mocks/forge-api.mjs';
import { uiResolver as R, searchDecisions, getRelatedDecisions, linkDecision, issueContextStatus } from '../src/index.js';

const decision = (id, ref, title, status, sourceType, sourceId) => ({
  id, ref, title, decision: title, rationale: null, alternatives: null, tags: 'payments,database', status,
  source_type: sourceType, source_id: sourceId, source_url: 'u', source_title: 't', superseded_by_ref: null,
});
const seen = decision('a', 'D-AAAAAA', 'Use PostgreSQL for payments', 'accepted', 'confluence', '111');
const hiddenPage = decision('b', 'D-BBBBBB', 'Payments database secret plan', 'accepted', 'confluence', '222');
const fromIssue = decision('c', 'D-CCCCCC', 'Payments database index', 'proposed', 'jira', 'MOBL-2');
const hiddenIssue = decision('d', 'D-DDDDDD', 'Payments database on HR project', 'accepted', 'jira', 'HR-9');
const all = [seen, hiddenPage, fromIssue, hiddenIssue];

db.handler = (q, p) => {
  if (q.includes('WHERE d.ref = ?')) return { rows: all.filter((d) => d.ref === p[0]) };
  if (q.includes('FROM decision_links l')) return { rows: [{ ...seen, link_type: 'affects' }, { ...hiddenPage, link_type: 'conflicts' }] };
  if (q.includes('SELECT DISTINCT decision_id, issue_key FROM decision_links')) {
    return { rows: [{ decision_id: 'a', issue_key: 'MOBL-1' }, { decision_id: 'a', issue_key: 'SECRET-1' }] };
  }
  if (q.includes("WHERE f.status = 'open' AND d.status = 'accepted'")) {
    const flag = (issueKey, d, rejected) => ({
      issue_key: issueKey, decision_id: d.id, score: 9, status: 'open', ref: d.ref, title: d.title,
      decision_text: d.decision, matched_terms: JSON.stringify({ topic: ['payments'], rejected }),
      source_type: d.source_type, source_id: d.source_id, updated_at: '2026-12-01 10:00:00',
    });
    return { rows: [flag('MOBL-2', seen, ['mysql']), flag('SECRET-2', seen, ['mysql']), flag('MOBL-1', hiddenPage, [])] };
  }
  if (q.includes('FROM drift_flags f')) {
    return {
      rows: [{
        issue_key: 'MOBL-1', decision_id: 'b', score: 9, status: 'open', ref: 'D-BBBBBB', title: 'secret',
        matched_terms: '{"topic":["payments"],"rejected":["mysql"]}', source_type: 'confluence', source_id: '222',
      }],
    };
  }
  if (q.includes('FROM decision_links WHERE decision_id')) {
    return { rows: [{ issue_key: 'MOBL-1', link_type: 'affects' }, { issue_key: 'SECRET-1', link_type: 'conflicts' }] };
  }
  if (q.includes('FROM decision_events')) {
    return {
      rows: [
        { event: 'linked', detail: 'MOBL-1 (affects)', created_at: 'x' },
        { event: 'linked', detail: 'SECRET-1 (conflicts)', created_at: 'y' },
        { event: 'status', detail: 'accepted', created_at: 'z' },
      ],
    };
  }
  if (q.includes('WHERE superseded_by = ?')) return { rows: [{ ref: 'D-EEEEEE', title: 'old hidden', source_type: 'confluence', source_id: '333' }] };
  if (q.includes('FROM decisions d')) return { rows: all };
  return { rows: [] };
};

const context = { extension: { issue: { key: 'MOBL-1' } }, siteUrl: 'https://site', accountId: 'u1' };
const NOT_FOUND = "That decision doesn't exist, or it comes from a page or work item you can't open.";

test('register lists, counts and searches only visible decisions', async () => {
  const register = await R.getRegister({ payload: { status: 'all' }, context });
  assert.deepEqual(register.decisions.map((d) => [d.ref, d.linkCount, d.driftCount]), [['D-AAAAAA', 1, 1], ['D-CCCCCC', 0, 0]]);
  assert.deepEqual(register.counts, { proposed: 1, accepted: 1, superseded: 0, rejected: 0 });
  const search = await R.getRegister({ payload: { status: 'current', q: 'index' }, context });
  assert.deepEqual(search.decisions.map((d) => d.ref), ['D-CCCCCC']);
});

test('register "Needs attention" and tiles only count what the user can see', async () => {
  const register = await R.getRegister({ payload: { status: 'current' }, context });
  // SECRET-2 (hidden work item) and the flag on D-BBBBBB (hidden page) are left out.
  assert.deepEqual(register.attention, [{
    issueKey: 'MOBL-2', ref: 'D-AAAAAA', title: 'Use PostgreSQL for payments', decisionText: 'Use PostgreSQL for payments',
    kind: 'conflict', topic: ['payments'], rejected: ['mysql'],
    issueSummary: 'Summary of MOBL-2', url: 'https://site/browse/MOBL-2',
  }]);
  assert.deepEqual(register.stats, { current: 2, flaggedWorkItems: 1, linkedWorkItems: 1, superseded: 0 });
});

test('sidebar hides decisions and warnings from pages the user cannot open', async () => {
  const panel = await R.getIssueDecisions({ context });
  assert.deepEqual(panel.decisions.map((d) => d.ref), ['D-AAAAAA', 'D-CCCCCC']);
  assert.equal(panel.hiddenCount, 2);
  assert.deepEqual(panel.drift, []);
  assert.deepEqual(panel.options, []);
});

test('detail of a hidden decision is refused; a visible one hides hidden links and history', async () => {
  assert.deepEqual(await R.getDecision({ payload: { ref: 'D-BBBBBB' }, context }), { ok: false, error: NOT_FOUND });
  const detail = await R.getDecision({ payload: { ref: 'D-AAAAAA' }, context });
  assert.deepEqual(detail.links.map((l) => l.issueKey), ['MOBL-1']);
  assert.equal(detail.hiddenLinks, 1);
  assert.deepEqual(detail.events.map((e) => e.detail), ['MOBL-1 (affects)', 'accepted']);
  assert.deepEqual(detail.replaces, []);
  assert.deepEqual(detail.candidates.map((c) => c.value), ['D-CCCCCC']);
});

test('hidden decisions cannot be changed, used as a replacement or linked', async () => {
  assert.deepEqual(await R.setDecisionStatus({ payload: { ref: 'D-BBBBBB', status: 'rejected' }, context }), { ok: false, error: NOT_FOUND });
  assert.deepEqual(await R.supersedeDecision({ payload: { ref: 'D-AAAAAA', byRef: 'D-BBBBBB', reason: 'duplicate' }, context }), { ok: false, error: NOT_FOUND });
  assert.deepEqual(await R.linkDecision({ payload: { ref: 'D-DDDDDD' }, context }), { ok: false, error: NOT_FOUND });
});

test('agent actions only return or link visible decisions', async () => {
  const search = await searchDecisions({ query: 'payments database', limit: 10 });
  assert.deepEqual(search.results.map((r) => r.ref), ['D-CCCCCC', 'D-AAAAAA']);
  const related = await getRelatedDecisions({ context: { jira: { issueKey: 'MOBL-1' } } });
  assert.deepEqual(related.linked.map((r) => r.ref), ['D-AAAAAA', 'D-CCCCCC']);
  assert.equal(related.hiddenLinkedCount, 2);
  assert.deepEqual(related.driftFlags, []);
  assert.deepEqual(await linkDecision({ ref: 'D-BBBBBB', issueKey: 'MOBL-1' }, {}), {
    linked: false,
    error: 'There is no recorded decision D-BBBBBB that you can access.',
  });
  assert.deepEqual(await issueContextStatus({ extension: { issue: { key: 'MOBL-1' } } }), { status: { type: 'badge', value: { label: '2' } } });
});

test('fails closed: if the page access check errors, page decisions are hidden', async () => {
  const pages = site.pages;
  site.pages = { has: () => { throw new Error('access check unavailable'); } };
  try {
    const register = await R.getRegister({ payload: { status: 'all' }, context });
    assert.deepEqual(register.decisions.map((d) => d.ref), ['D-CCCCCC']);
  } finally {
    site.pages = pages;
  }
});
