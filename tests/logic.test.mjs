// Pure logic: conflict detection and duplicate detection. No Forge APIs involved.
// The work item titles are the real ones from the development site (MOBL-58 to MOBL-63).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDrift } from '../src/lib/drift.js';
import { isLikelyDuplicate } from '../src/lib/similarity.js';

const fargate = {
  id: 'fg',
  ref: 'D-6D7CF1',
  title: 'Deploy payments service on AWS ECS Fargate',
  decision: 'Deploy the payments service on AWS ECS Fargate rather than Kubernetes.',
  rationale: 'No Kubernetes experience.',
  alternatives: 'Kubernetes',
  tags: 'aws,fargate,deployment',
  status: 'accepted',
};
const postgres = {
  id: 'pg',
  ref: 'D-C56494',
  title: 'Use PostgreSQL for the payments service',
  decision: 'Use PostgreSQL instead of MongoDB for the payments service.',
  rationale: 'Need multi-row transactions and strong consistency for ledger entries.',
  alternatives: 'MongoDB',
  tags: 'database,postgresql,payments',
  status: 'accepted',
};
const workItem = (summary) => ({ key: 'MOBL-1', summary, description: '', labels: [], components: [] });
const check = (summary) => findDrift(workItem(summary), [fargate, postgres]);

test('flags a conflict when work mentions an option the decision rejected', () => {
  const [flag, ...rest] = check('Move payments webhooks to a self-managed Kubernetes cluster');
  assert.equal(rest.length, 0);
  assert.equal(flag.decisionId, 'fg');
  assert.equal(flag.kind, 'conflict');
  assert.deepEqual(flag.rejected, ['kubernetes']);
  assert.deepEqual(flag.topic, ['payments']);
});

test('flags MongoDB work against the PostgreSQL decision', () => {
  const [flag] = check('Store payment ledger entries in MongoDB');
  assert.equal(flag.decisionId, 'pg');
  assert.equal(flag.kind, 'conflict');
  assert.deepEqual(flag.rejected, ['mongodb']);
});

test('marks work that carries a decision out as related, not a conflict', () => {
  const [flag] = check('Set up ECS Fargate deployment for payments service');
  assert.equal(flag.decisionId, 'fg');
  assert.equal(flag.kind, 'related');
  assert.deepEqual(flag.rejected, []);
});

test('ignores unrelated work', () => {
  assert.deepEqual(check('Add dark mode to the mobile settings screen'), []);
});

test('needs a shared topic before calling something a conflict', () => {
  // Mentions MongoDB but nothing about payments, so it is not flagged.
  assert.deepEqual(check('Store refund records in MongoDB'), []);
});

test('folds plurals and reports the words as written', () => {
  const [flag] = check('Kubernetes clusters for payments services');
  assert.equal(flag.kind, 'conflict');
  assert.deepEqual(flag.rejected, ['kubernetes']);
});

test('recognises a reworded duplicate and keeps different decisions apart', () => {
  const recorded = {
    title: 'Run the payments service on AWS ECS Fargate',
    decision: 'Deploy the payments service as containers on AWS ECS Fargate instead of EC2 instances.',
  };
  const reworded = {
    title: 'Use ECS Fargate to host the payments service',
    decision: 'The payments service will run on AWS ECS Fargate containers, not EC2.',
  };
  const different = { title: 'Use Redis for session caching', decision: 'Cache user sessions in Redis.' };
  assert.equal(isLikelyDuplicate(reworded, recorded), true);
  assert.equal(isLikelyDuplicate(different, recorded), false);
});
