// Automatic conflict checks on Jira events, the sidebar, the agent action and dismissing.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './mocks/forge-sql.mjs';
import { site } from './mocks/forge-api.mjs';
import { onIssueEvent, uiResolver as R, getRelatedDecisions, issueContextStatus } from '../src/index.js';

site.summary = 'Move the payments service to Kubernetes';
site.issues.add('MOBL-60');

const fargate = {
  id: 'fg', ref: 'D-6D7CF1', title: 'Deploy payments service on AWS ECS Fargate',
  decision: 'Deploy the payments service on AWS ECS Fargate rather than Kubernetes.',
  rationale: 'No Kubernetes experience.', alternatives: 'Kubernetes', tags: 'aws,fargate,deployment',
  status: 'accepted', source_type: 'confluence', source_id: '111',
};
const flags = new Map();
const flagDb = (q, p) => {
  if (q.includes("WHERE status = 'accepted' ORDER BY")) return { rows: [fargate] };
  if (q.includes('SELECT DISTINCT decision_id FROM decision_links')) return { rows: [] };
  if (q.startsWith('INSERT INTO drift_flags')) {
    flags.set(p[2], { issue_key: p[1], decision_id: p[2], score: p[3], matched_terms: p[4], status: flags.get(p[2])?.status ?? 'open' });
    return { rows: { affectedRows: 1 } };
  }
  if (q.startsWith('DELETE FROM drift_flags')) return { rows: { affectedRows: 0 } };
  if (q.includes('FROM drift_flags f JOIN decisions d')) {
    return {
      rows: [...flags.values()].filter((f) => f.status === 'open')
        .map((f) => ({ ...f, ref: fargate.ref, title: fargate.title, decision_text: fargate.decision, source_type: 'confluence', source_id: '111' })),
    };
  }
  if (q.startsWith('UPDATE drift_flags')) {
    const flag = flags.get(p[3]);
    if (flag) flag.status = p[0];
    return { rows: {} };
  }
  if (q.includes('WHERE d.ref = ?')) return { rows: [fargate] };
  return { rows: [] };
};
const panelContext = { extension: { issue: { key: 'MOBL-60' } }, accountId: 'acc1', siteUrl: 'https://site' };

test('an edit that only changes status is ignored (no API calls)', async () => {
  db.handler = flagDb;
  site.calls.length = 0;
  await onIssueEvent({ eventType: 'avi:jira:updated:issue', issue: { key: 'MOBL-60' }, changelog: { items: [{ field: 'status', fieldId: 'status' }] } });
  assert.equal(site.calls.length, 0);
});

test('a new work item that goes against a decision is flagged, reading as the app', async () => {
  db.handler = flagDb;
  site.calls.length = 0;
  await onIssueEvent({ eventType: 'avi:jira:created:issue', issue: { key: 'MOBL-60' } });
  const flag = flags.get('fg');
  assert.equal(flag.status, 'open');
  assert.deepEqual(JSON.parse(flag.matched_terms), { topic: ['payments'], rejected: ['kubernetes'] });
  assert.deepEqual([...new Set(site.calls.map(([who]) => who))], ['app']);
});

test('the sidebar and the agent both see the warning', async () => {
  db.handler = flagDb;
  const panel = await R.getIssueDecisions({ context: panelContext });
  assert.deepEqual(panel.drift, [{
    issueKey: 'MOBL-60', ref: 'D-6D7CF1', title: 'Deploy payments service on AWS ECS Fargate',
    decisionText: 'Deploy the payments service on AWS ECS Fargate rather than Kubernetes.',
    kind: 'conflict', topic: ['payments'], rejected: ['kubernetes'],
  }]);
  const related = await getRelatedDecisions({ context: { jira: { issueKey: 'MOBL-60' } } });
  assert.deepEqual(related.driftFlags, [{
    ref: 'D-6D7CF1', title: 'Deploy payments service on AWS ECS Fargate', kind: 'conflict',
    rejectedOptionsMentioned: ['kubernetes'], sharedTopics: ['payments'],
  }]);
});

test('a dismissed warning stays dismissed after the work item is edited', async () => {
  db.handler = flagDb;
  assert.deepEqual(await R.dismissDrift({ payload: { ref: 'D-6D7CF1' }, context: panelContext }), { ok: true });
  await onIssueEvent({ eventType: 'avi:jira:updated:issue', issue: { key: 'MOBL-60' }, changelog: { items: [{ field: 'summary' }] } });
  assert.equal(flags.get('fg').status, 'dismissed');
  assert.equal((await R.getIssueDecisions({ context: panelContext })).drift.length, 0);
  assert.deepEqual(await R.checkDrift({ context: panelContext }), { ok: true, count: 0 });
});

test('the register can dismiss a warning by sending the work item key (no work item context)', async () => {
  db.handler = flagDb;
  flags.set('fg', { ...flags.get('fg'), status: 'open' });
  const result = await R.dismissDrift({ payload: { ref: 'D-6D7CF1', issueKey: 'mobl-60' }, context: { accountId: 'acc1' } });
  assert.deepEqual(result, { ok: true });
  assert.equal(flags.get('fg').status, 'dismissed');
  assert.deepEqual(await R.dismissDrift({ payload: { ref: 'D-6D7CF1', issueKey: "x'; drop" }, context: {} }), {
    ok: false,
    error: 'Nothing to update.',
  });
});

test('sidebar header: conflict, related, linked only, nothing, and a bad key', async () => {
  const flagRow = (rejected) => ({
    issue_key: 'MOBL-60', decision_id: 'fg', score: 13, status: 'open', ref: 'D-6D7CF1', title: 'x',
    matched_terms: JSON.stringify({ topic: ['payments'], rejected }), source_type: 'confluence', source_id: '111',
  });
  const linked = [{ id: 'pg', ref: 'D-C56494', source_type: 'confluence', source_id: '111' }];
  const cases = [
    ['conflict', [flagRow(['kubernetes'])], [], { status: { type: 'lozenge', value: { label: 'May conflict', type: 'moved' } } }],
    ['related', [flagRow([])], [], { status: { type: 'lozenge', value: { label: '1 related', type: 'inprogress' } } }],
    ['linked only', [], linked, { status: { type: 'badge', value: { label: '1' } } }],
    ['nothing', [], [], {}],
  ];
  for (const [name, flagRows, linkRows, expected] of cases) {
    db.handler = (q) => (q.includes('FROM drift_flags f') ? { rows: flagRows } : q.includes('FROM decision_links l') ? { rows: linkRows } : { rows: [] });
    assert.deepEqual(await issueContextStatus({ extension: { issue: { key: 'MOBL-60' } } }), expected, name);
  }
  assert.deepEqual(await issueContextStatus({ extension: { issue: { key: "x'; drop" } } }), {});
});
