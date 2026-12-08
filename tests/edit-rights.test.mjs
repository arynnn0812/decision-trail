// Changing a decision needs edit rights on its source page or work item (audit finding H1),
// and restoring a superseded decision needs an explicit confirmation (bug B4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './mocks/forge-sql.mjs';
import { site } from './mocks/forge-api.mjs';
import { uiResolver as R } from '../src/index.js';

const decision = (id, ref, status, sourceType, sourceId, supersededByRef = null) => ({
  id, ref, title: ref, decision: ref, status, source_type: sourceType, source_id: sourceId,
  superseded_by_ref: supersededByRef,
});
const fromPage = decision('p', 'D-111111', 'accepted', 'confluence', '111');
const fromIssue = decision('i', 'D-222222', 'proposed', 'jira', 'MOBL-2');
const replacement = decision('r', 'D-333333', 'accepted', 'confluence', '111');
const superseded = decision('s', 'D-444444', 'superseded', 'confluence', '111', 'D-333333');
const all = [fromPage, fromIssue, replacement, superseded];

db.handler = (q, p) => {
  if (q.includes('WHERE d.ref = ?')) return { rows: all.filter((d) => d.ref === p[0]) };
  return { rows: [] };
};
const context = { accountId: 'u1' };
const EDIT_DENIED = 'Only people who can edit the page or work item this decision came from can change it.';
const updates = () => db.log.filter((s) => s.query.startsWith('UPDATE decisions'));

/** Runs fn with the fake user unable to edit anything. */
async function asViewer(fn) {
  const [pages, issues] = [site.editablePages, site.editableIssues];
  site.editablePages = new Set();
  site.editableIssues = new Set();
  try {
    return await fn();
  } finally {
    site.editablePages = pages;
    site.editableIssues = issues;
  }
}

test('a viewer who cannot edit the source page cannot change the status', async () => {
  db.log.length = 0;
  const result = await asViewer(() => R.setDecisionStatus({ payload: { ref: 'D-111111', status: 'rejected' }, context }));
  assert.deepEqual(result, { ok: false, error: EDIT_DENIED });
  assert.equal(updates().length, 0);
});

test('a viewer who cannot edit the source work item cannot change the status', async () => {
  const result = await asViewer(() => R.setDecisionStatus({ payload: { ref: 'D-222222', status: 'accepted' }, context }));
  assert.deepEqual(result, { ok: false, error: EDIT_DENIED });
});

test('an editor can change the status', async () => {
  db.log.length = 0;
  assert.deepEqual(await R.setDecisionStatus({ payload: { ref: 'D-111111', status: 'rejected' }, context }), { ok: true });
  assert.equal(updates().length, 1);
});

test('a viewer cannot supersede a decision', async () => {
  const result = await asViewer(() =>
    R.supersedeDecision({ payload: { ref: 'D-111111', byRef: 'D-333333', reason: 'superseded' }, context })
  );
  assert.deepEqual(result, { ok: false, error: EDIT_DENIED });
});

test('restoring a superseded decision needs an explicit confirmation', async () => {
  db.log.length = 0;
  const unconfirmed = await R.setDecisionStatus({ payload: { ref: 'D-444444', status: 'accepted' }, context });
  assert.equal(unconfirmed.ok, false);
  assert.equal(unconfirmed.needsConfirm, true);
  assert.match(unconfirmed.error, /replaced by D-333333/);
  assert.equal(updates().length, 0);
  const confirmed = await R.setDecisionStatus({ payload: { ref: 'D-444444', status: 'accepted', confirmRestore: true }, context });
  assert.deepEqual(confirmed, { ok: true });
  assert.equal(updates().length, 1);
});

test('if Jira cannot confirm edit rights, the change is refused (fails closed)', async () => {
  const issues = site.editableIssues;
  site.editableIssues = { has: () => { throw new Error('permission service down'); } };
  try {
    const result = await R.setDecisionStatus({ payload: { ref: 'D-222222', status: 'accepted' }, context });
    assert.deepEqual(result, { ok: false, error: EDIT_DENIED });
  } finally {
    site.editableIssues = issues;
  }
});
