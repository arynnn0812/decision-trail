// Weekly personal-data report: what is reported, and what happens to closed accounts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { db } from './mocks/forge-sql.mjs';
import { site } from './mocks/forge-api.mjs';
import { reportStoredAccounts } from '../src/index.js';
import { toIsoTimestamp } from '../src/privacy/report.js';

const stored = {
  decisions: [{ account_id: 'acc-1', updated_at: '2026-11-20 10:00:00' }],
  decision_links: [{ account_id: 'acc-2', updated_at: '2026-11-24 11:59:00' }],
  decision_events: [
    { account_id: 'acc-1', updated_at: '2026-11-24 12:00:00' },
    { account_id: 'unknown', updated_at: '2026-11-24 12:00:00' },
  ],
};
const storedDb = (q) => {
  for (const table of Object.keys(stored)) {
    if (q.includes(`FROM ${table} `) || q.includes(`FROM ${table}\n`)) {
      if (q.startsWith('SELECT')) return { rows: stored[table] };
    }
  }
  return { rows: [] };
};

test('reports every stored account once, with its latest time, and never "unknown"', async () => {
  db.handler = storedDb;
  site.accountUpdates = [{ accountId: 'acc-2', status: 'updated' }];
  db.log.length = 0;
  const result = await reportStoredAccounts();
  assert.deepEqual(result, { reported: 2, erased: 0 });
  assert.deepEqual(site.reported, [
    { accountId: 'acc-1', updatedAt: '2026-11-24T12:00:00.000Z' },
    { accountId: 'acc-2', updatedAt: '2026-11-24T11:59:00.000Z' },
  ]);
  assert.equal(db.log.filter((s) => s.query.startsWith('UPDATE')).length, 0, '"updated" needs no change');
});

test('erases a closed account from every table', async () => {
  db.handler = storedDb;
  site.accountUpdates = [{ accountId: 'acc-1', status: 'closed' }];
  db.log.length = 0;
  const result = await reportStoredAccounts();
  assert.deepEqual(result, { reported: 2, erased: 1 });
  const erased = db.log.filter((s) => s.query.startsWith('UPDATE'));
  assert.deepEqual(erased.map((s) => s.query), [
    'UPDATE decisions SET created_by = NULL WHERE created_by = ?',
    'UPDATE decision_links SET created_by = NULL WHERE created_by = ?',
    'UPDATE decision_events SET actor_account_id = NULL WHERE actor_account_id = ?',
  ]);
  assert.ok(erased.every((s) => s.params[0] === 'acc-1'));
});

test('does not call the reporting API when no account IDs are stored', async () => {
  db.handler = () => ({ rows: [] });
  site.reported = undefined;
  assert.deepEqual(await reportStoredAccounts(), { reported: 0, erased: 0 });
  assert.equal(site.reported, undefined);
});

test('a failed run is logged and returns an error flag, so the next run retries', async () => {
  db.handler = () => {
    throw new Error('database unavailable');
  };
  assert.deepEqual(await reportStoredAccounts(), { reported: 0, erased: 0, error: true });
});

test('timestamps are converted to ISO 8601 (UTC)', () => {
  assert.equal(toIsoTimestamp('2026-11-24 11:39:00'), '2026-11-24T11:39:00.000Z');
  assert.equal(toIsoTimestamp(new Date('2026-12-01T00:00:00Z')), '2026-12-01T00:00:00.000Z');
});
