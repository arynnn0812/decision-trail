/**
 * Data access for drift flags: "work item X may go against / relate to
 * decision Y". One row per (work item, decision). Status is open, dismissed
 * or linked. A dismissed flag is never reopened automatically.
 */
import { sql } from '@forge/sql';
import { randomUUID } from 'node:crypto';
import { ensureSchema } from './schema';

function now() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/** matched_terms holds {"topic":[...],"rejected":[...]} as JSON. */
function parseTerms(value) {
  try {
    const parsed = JSON.parse(value ?? '{}');
    return { topic: parsed.topic ?? [], rejected: parsed.rejected ?? [] };
  } catch {
    return { topic: [], rejected: [] };
  }
}

// Flag plus the decision it points at, including that decision's source so
// callers can check the user may see it.
const FLAG_COLUMNS = `f.issue_key, f.decision_id, f.score, f.matched_terms, f.status, f.updated_at,
  d.ref, d.title, d.decision AS decision_text, d.source_type, d.source_id`;

function toFlag(row) {
  const terms = parseTerms(row.matched_terms);
  return {
    sourceType: row.source_type,
    sourceId: row.source_id,
    issueKey: row.issue_key,
    decisionId: row.decision_id,
    ref: row.ref,
    title: row.title,
    decisionText: row.decision_text ?? null,
    status: row.status,
    score: Number(row.score),
    kind: terms.rejected.length ? 'conflict' : 'related',
    topic: terms.topic,
    rejected: terms.rejected,
    updatedAt: row.updated_at,
  };
}

/** Accepted decisions with the fields the matcher needs. */
export async function listAcceptedForDrift(limit = 300) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT id, ref, title, decision, rationale, alternatives, tags FROM decisions
       WHERE status = 'accepted' ORDER BY updated_at DESC LIMIT ${Math.min(Math.max(Number(limit) || 300, 1), 500)}`
    )
    .execute();
  return result.rows;
}

/** Ids of decisions already linked to the work item (people have reviewed those). */
export async function linkedDecisionIds(issueKey) {
  await ensureSchema();
  const result = await sql
    .prepare('SELECT DISTINCT decision_id FROM decision_links WHERE issue_key = ?')
    .bindParams(issueKey)
    .execute();
  return new Set(result.rows.map((r) => r.decision_id));
}

/** Creates or refreshes an open flag. Dismissed and linked flags keep their status. */
export async function upsertFlag(issueKey, flag) {
  await ensureSchema();
  const ts = now();
  const terms = JSON.stringify({ topic: flag.topic, rejected: flag.rejected }).slice(0, 512);
  await sql
    .prepare(
      `INSERT INTO drift_flags (id, issue_key, decision_id, score, matched_terms, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'open', ?, ?)
       ON DUPLICATE KEY UPDATE score = VALUES(score), matched_terms = VALUES(matched_terms), updated_at = VALUES(updated_at)`
    )
    .bindParams(randomUUID(), issueKey, flag.decisionId, flag.score, terms, ts, ts)
    .execute();
}

/** Deletes open flags on a work item that no longer match. */
export async function clearStaleFlags(issueKey, keepDecisionIds) {
  await ensureSchema();
  const keep = [...keepDecisionIds];
  const notIn = keep.length ? ` AND decision_id NOT IN (${keep.map(() => '?').join(', ')})` : '';
  await sql
    .prepare(`DELETE FROM drift_flags WHERE issue_key = ? AND status = 'open'${notIn}`)
    .bindParams(issueKey, ...keep)
    .execute();
}

/** Open flags on a work item, for decisions that are still accepted. */
export async function getOpenFlagsForIssue(issueKey) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${FLAG_COLUMNS}
       FROM drift_flags f JOIN decisions d ON d.id = f.decision_id
       WHERE f.issue_key = ? AND f.status = 'open' AND d.status = 'accepted'
       ORDER BY f.score DESC LIMIT 10`
    )
    .bindParams(issueKey)
    .execute();
  return result.rows.map(toFlag).sort((a, b) => (a.kind === b.kind ? b.score - a.score : a.kind === 'conflict' ? -1 : 1));
}

/** Open flags pointing at one decision (for the register's detail view). */
export async function getOpenFlagsForDecision(decisionId) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${FLAG_COLUMNS}
       FROM drift_flags f JOIN decisions d ON d.id = f.decision_id
       WHERE f.decision_id = ? AND f.status = 'open'
       ORDER BY f.updated_at DESC LIMIT 50`
    )
    .bindParams(decisionId)
    .execute();
  return result.rows.map(toFlag);
}

/** Every open flag as (decision_id, issue_key), for per-user counts. */
export async function listOpenFlags() {
  await ensureSchema();
  const result = await sql
    .prepare("SELECT decision_id, issue_key FROM drift_flags WHERE status = 'open' LIMIT 2000")
    .execute();
  return result.rows;
}

/**
 * Open flags on accepted decisions, newest first, with the decision text, for
 * the register's "Needs attention" list and its counts. Flags left on a
 * decision that has since been superseded or rejected are not shown.
 */
export async function listOpenFlagDetails(limit = 500) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${FLAG_COLUMNS} FROM drift_flags f JOIN decisions d ON d.id = f.decision_id
       WHERE f.status = 'open' AND d.status = 'accepted'
       ORDER BY f.updated_at DESC LIMIT ${Math.min(Math.max(Number(limit) || 500, 1), 2000)}`
    )
    .execute();
  return (result.rows ?? []).map(toFlag);
}

/** Marks a flag dismissed or linked. */
export async function setFlagStatus(issueKey, decisionId, status) {
  await ensureSchema();
  await sql
    .prepare('UPDATE drift_flags SET status = ?, updated_at = ? WHERE issue_key = ? AND decision_id = ?')
    .bindParams(status, now(), issueKey, decisionId)
    .execute();
}
