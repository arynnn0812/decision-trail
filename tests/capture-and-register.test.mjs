// Capturing decisions (duplicate checks) and the register / detail / lifecycle resolvers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './mocks/forge-sql.mjs';
import { getSource, saveDecision, uiResolver as R } from '../src/index.js';

const fargate = {
  id: 'aaaa', ref: 'D-6D7CF1', title: 'Run the payments service on AWS ECS Fargate',
  decision: 'Deploy the payments service as containers on AWS ECS Fargate instead of EC2 instances.',
  status: 'accepted', superseded_by_ref: null, source_type: 'confluence', source_id: '111',
};
const older = {
  id: 'bbbb', ref: 'D-49CE2A', title: 'Deploy payments on ECS Fargate',
  decision: 'Payments service runs on AWS ECS Fargate containers rather than EC2.',
  status: 'accepted', superseded_by_ref: null, source_type: 'confluence', source_id: '111',
};
const fromPage = { context: { confluence: { contentId: '3342337', spaceKey: 'MSD' }, accountId: 'acc1' } };

test('capture: get-source tells the agent which decisions are already recorded from the page', async () => {
  const superseded = { ...older, status: 'superseded', superseded_by_ref: 'D-6D7CF1' };
  db.handler = (q, p) => {
    if (q.includes('d.source_type = ? AND d.source_id = ?')) {
      assert.deepEqual(p, ['confluence', '3342337']);
      return { rows: [fargate, superseded] };
    }
    return { rows: [] };
  };
  const result = await getSource({ context: { confluence: { contentId: '3342337', spaceKey: 'MSD' } } });
  assert.equal(result.error, undefined);
  assert.equal(result.sourceId, '3342337');
  assert.deepEqual(result.alreadyRecorded, [
    { ref: 'D-6D7CF1', title: 'Run the payments service on AWS ECS Fargate', status: 'accepted', replacedBy: null },
    { ref: 'D-49CE2A', title: 'Deploy payments on ECS Fargate', status: 'superseded', replacedBy: 'D-6D7CF1' },
  ]);
});

test('capture: get-source still returns the page if the recorded-decisions lookup fails', async () => {
  db.handler = (q) => {
    if (q.includes('d.source_type = ? AND d.source_id = ?')) throw new Error('database unavailable');
    return { rows: [] };
  };
  const result = await getSource({ context: { confluence: { contentId: '3342337', spaceKey: 'MSD' } } });
  assert.equal(result.sourceId, '3342337');
  assert.equal(result.alreadyRecorded, null);
});

test('capture: a reworded copy of a recorded decision is not saved again', async () => {
  db.handler = (q) => {
    if (q.includes('WHERE fingerprint')) return { rows: [] };
    if (q.includes('d.source_type = ? AND d.source_id = ?')) return { rows: [fargate, older] };
    if (q.includes('WHERE d.ref = ?')) return { rows: [fargate] };
    return { rows: [] };
  };
  const result = await saveDecision({
    title: 'Use ECS Fargate to host the payments service',
    decision: 'The payments service will run on AWS ECS Fargate containers, not EC2.',
    ...fromPage,
  }, {});
  assert.equal(result.saved, false);
  assert.equal(result.duplicate, true);
  assert.equal(result.ref, 'D-6D7CF1');
  assert.match(result.message, /Nothing was saved/);
});

test('capture: a genuinely different decision is saved with a new ref', async () => {
  const result = await saveDecision({ title: 'Use Redis for session caching', decision: 'Cache user sessions in Redis.', ...fromPage }, {});
  assert.equal(result.saved, true);
  assert.match(result.ref, /^D-[0-9A-F]{6}$/);
});

const registerDb = (q, p) => {
  if (q.includes('WHERE d.ref = ?')) return { rows: [p[0] === 'D-6D7CF1' ? fargate : { ...older }] };
  if (q.includes('FROM decisions d')) return { rows: [fargate, older] };
  if (q.includes('FROM decision_links WHERE')) return { rows: [{ issue_key: 'MOBL-1', link_type: 'affects', created_at: '2026-11-20 10:00:00' }] };
  if (q.includes('FROM decision_events')) return { rows: [{ event: 'captured', detail: 'from Payments', created_at: '2026-11-20 10:00:00' }] };
  return { rows: [] };
};

test('register: counts and search come from the visible decisions', async () => {
  db.handler = registerDb;
  const result = await R.getRegister({ payload: { status: 'all', q: 'fargate deploy' }, context: {} });
  assert.deepEqual(result.counts, { proposed: 0, accepted: 2, superseded: 0, rejected: 0 });
  assert.deepEqual(result.decisions.map((d) => d.ref), ['D-6D7CF1', 'D-49CE2A']);
});

test('detail: links, history and replacement candidates', async () => {
  db.handler = registerDb;
  const detail = await R.getDecision({ payload: { ref: 'd-49ce2a' }, context: { siteUrl: 'https://one-atlas-jjmc.atlassian.net' } });
  assert.equal(detail.ok, true);
  assert.deepEqual(detail.links, [{ issueKey: 'MOBL-1', linkType: 'affects', url: 'https://one-atlas-jjmc.atlassian.net/browse/MOBL-1' }]);
  assert.deepEqual(detail.candidates.map((c) => c.value), ['D-6D7CF1']);
  assert.deepEqual(detail.events, [{ event: 'captured', detail: 'from Payments', at: '2026-11-20 10:00:00' }]);
});

test('lifecycle: a decision cannot replace itself', async () => {
  db.handler = registerDb;
  const result = await R.supersedeDecision({ payload: { ref: 'D-6D7CF1', byRef: 'D-6D7CF1', reason: 'duplicate' }, context: {} });
  assert.deepEqual(result, { ok: false, error: 'A decision cannot replace itself.' });
});

test('lifecycle: marking a duplicate supersedes it and records a history event', async () => {
  db.handler = registerDb;
  db.log.length = 0;
  const result = await R.supersedeDecision({ payload: { ref: 'D-49CE2A', byRef: 'D-6D7CF1', reason: 'duplicate' }, context: { accountId: 'acc1' } });
  assert.deepEqual(result, { ok: true });
  const update = db.log.find((s) => s.query.includes("SET status = 'superseded'"));
  assert.ok(update, 'superseded UPDATE was run');
  assert.equal(update.params[0], 'aaaa');
  assert.equal(update.params.at(-1), 'bbbb');
  const event = db.log.find((s) => s.query.includes('INSERT INTO decision_events'));
  assert.equal(event.params[2], 'duplicate');
  assert.equal(event.params[3], 'duplicate of D-6D7CF1');
});

test('lifecycle: an unknown status is refused', async () => {
  db.handler = registerDb;
  const result = await R.setDecisionStatus({ payload: { ref: 'D-49CE2A', status: 'deleted' }, context: {} });
  assert.deepEqual(result, { ok: false, error: 'Choose a valid status.' });
});
