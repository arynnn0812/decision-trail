/**
 * Weekly personal-data report (scheduled trigger).
 *
 * Decision Trail keeps the Atlassian account ID of whoever captured, linked or
 * changed a decision. Atlassian requires apps that store account IDs to report
 * them regularly: https://developer.atlassian.com/platform/forge/user-privacy-guidelines/
 *
 * Each run reports every stored account ID with the time we last stored data
 * for it. When Atlassian says an account is closed, we erase that ID from every
 * table. We store nothing else about accounts (no names, emails or avatars), so
 * an "updated" answer needs no action.
 *
 * Account IDs are never written to the logs.
 */
import { privacy } from '@forge/api';
import { sql } from '@forge/sql';
import { ensureSchema } from '../db/schema';

// Every place an account ID is stored. Fixed names, never user input.
export const ACCOUNT_COLUMNS = [
  { table: 'decisions', column: 'created_by' },
  { table: 'decision_links', column: 'created_by' },
  { table: 'decision_events', column: 'actor_account_id' },
];

/** Forge SQL DATETIME (UTC) → ISO 8601, as the reporting API expects. */
export function toIsoTimestamp(value) {
  if (value instanceof Date) return value.toISOString();
  const text = String(value ?? '').trim();
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(text) ? `${text.replace(' ', 'T')}Z` : text;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

/** Every stored account ID with the latest time we stored data for it. */
export async function listStoredAccounts() {
  await ensureSchema();
  const latest = new Map();
  for (const { table, column } of ACCOUNT_COLUMNS) {
    const result = await sql
      .prepare(
        `SELECT ${column} AS account_id, MAX(created_at) AS updated_at FROM ${table}
         WHERE ${column} IS NOT NULL AND ${column} <> ? GROUP BY ${column}`
      )
      .bindParams('unknown')
      .execute();
    for (const row of result.rows ?? []) {
      if (!row.account_id || row.account_id === 'unknown') continue;
      const updatedAt = toIsoTimestamp(row.updated_at);
      const previous = latest.get(row.account_id);
      if (!previous || updatedAt > previous) latest.set(row.account_id, updatedAt);
    }
  }
  return [...latest].map(([accountId, updatedAt]) => ({ accountId, updatedAt }));
}

/** Removes a closed account's ID everywhere it is stored. */
export async function eraseAccount(accountId) {
  for (const { table, column } of ACCOUNT_COLUMNS) {
    await sql.prepare(`UPDATE ${table} SET ${column} = NULL WHERE ${column} = ?`).bindParams(accountId).execute();
  }
}

export async function reportStoredAccounts() {
  try {
    const accounts = await listStoredAccounts();
    if (accounts.length === 0) {
      console.log('personal-data report: no stored account IDs');
      return { reported: 0, erased: 0 };
    }
    const updates = await privacy.reportPersonalData(accounts);
    const closed = (updates ?? []).filter((u) => u.status === 'closed').map((u) => u.accountId);
    for (const accountId of closed) await eraseAccount(accountId);
    console.log(`personal-data report: reported ${accounts.length} account(s), erased ${closed.length} closed account(s)`);
    return { reported: accounts.length, erased: closed.length };
  } catch (error) {
    // The next weekly run tries again.
    console.error('personal-data report failed', error);
    return { reported: 0, erased: 0, error: true };
  }
}
