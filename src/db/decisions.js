/**
 * Data access for decisions and their links to Jira work items.
 * All values go through bound parameters (?) so user or AI text can never
 * change the SQL itself.
 */
import { sql } from '@forge/sql';
import { randomUUID, createHash } from 'node:crypto';
import { ensureSchema } from './schema';

const DECISION_COLUMNS = `d.id, d.ref, d.title, d.decision, d.rationale, d.alternatives, d.status,
  d.owner_name, d.decided_on, d.source_type, d.source_id, d.source_url, d.source_title,
  d.project_key, d.space_key, d.tags, d.superseded_by, d.created_at, d.updated_at`;

/** Current time in the DATETIME format MySQL/TiDB expects (UTC). */
function now() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/** Human-friendly reference such as D-3F9A2C, derived from the UUID. */
function makeRef(id) {
  return `D-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

/**
 * The same decision title from the same source counts as a duplicate.
 * Normalising case and spacing stops near-identical re-saves.
 */
export function fingerprint(title, sourceType, sourceId) {
  const normalised = title.toLowerCase().replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(`${normalised}|${sourceType}|${sourceId}`).digest('hex');
}

export async function findByFingerprint(fp) {
  await ensureSchema();
  const result = await sql
    .prepare('SELECT id, ref, title FROM decisions WHERE fingerprint = ?')
    .bindParams(fp)
    .execute();
  return result.rows[0] ?? null;
}

/** Inserts one decision and returns its id and reference. */
export async function insertDecision(d) {
  await ensureSchema();
  const id = randomUUID();
  const ref = makeRef(id);
  const ts = now();
  await sql
    .prepare(
      `INSERT INTO decisions (id, ref, title, decision, rationale, alternatives, status, owner_name,
        decided_on, source_type, source_id, source_url, source_title, project_key, space_key, tags,
        fingerprint, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .bindParams(
      id, ref, d.title, d.decision, d.rationale, d.alternatives, d.status, d.ownerName,
      d.decidedOn, d.sourceType, d.sourceId, d.sourceUrl, d.sourceTitle, d.projectKey,
      d.spaceKey, d.tags, d.fingerprint, d.createdBy, ts, ts
    )
    .execute();
  return { id, ref };
}

/** Links a decision to Jira work items. Existing links are left as they are. */
export async function linkIssues(decisionId, issueKeys, linkType, accountId) {
  await ensureSchema();
  for (const issueKey of issueKeys) {
    await sql
      .prepare(
        `INSERT IGNORE INTO decision_links (id, decision_id, issue_key, link_type, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bindParams(randomUUID(), decisionId, issueKey, linkType, accountId, now())
      .execute();
  }
}

/** Escapes LIKE wildcards so a search for "100%" is taken literally. */
function escapeLike(term) {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/**
 * Keyword search. SQL narrows the candidates (any term matching title,
 * decision, rationale or tags); JavaScript then ranks them, weighting title
 * and tag matches higher.
 */
export async function searchDecisions({ terms, projectKey, limit }) {
  await ensureSchema();
  const conditions = ["d.status <> 'rejected'"];
  const params = [];

  if (terms.length) {
    const perTerm = terms.map(
      () => "(LOWER(d.title) LIKE ? OR LOWER(d.decision) LIKE ? OR LOWER(COALESCE(d.rationale, '')) LIKE ? OR LOWER(COALESCE(d.tags, '')) LIKE ?)"
    );
    conditions.push(`(${perTerm.join(' OR ')})`);
    for (const term of terms) {
      const like = `%${escapeLike(term)}%`;
      params.push(like, like, like, like);
    }
  }
  if (projectKey) {
    conditions.push('d.project_key = ?');
    params.push(projectKey);
  }

  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d
       WHERE ${conditions.join(' AND ')}
       ORDER BY d.updated_at DESC LIMIT 200`
    )
    .bindParams(...params)
    .execute();

  const scored = result.rows.map((row) => ({ ...row, score: scoreRow(row, terms) }));
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

function scoreRow(row, terms) {
  const title = (row.title ?? '').toLowerCase();
  const tags = (row.tags ?? '').toLowerCase();
  const body = `${row.decision ?? ''} ${row.rationale ?? ''}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (title.includes(term)) score += 3;
    if (tags.includes(term)) score += 2;
    if (body.includes(term)) score += 1;
  }
  // Superseded decisions are still useful history, but rank below current ones.
  if (row.status === 'superseded') score -= 0.5;
  return score;
}

/** One decision by its reference (D-3F9A2C), or null. */
export async function findByRef(ref) {
  await ensureSchema();
  const result = await sql
    .prepare(`SELECT ${DECISION_COLUMNS} FROM decisions d WHERE d.ref = ?`)
    .bindParams(ref)
    .execute();
  return result.rows[0] ?? null;
}

/** Removes every link between a decision and a work item. */
export async function unlinkIssue(decisionId, issueKey) {
  await ensureSchema();
  await sql
    .prepare('DELETE FROM decision_links WHERE decision_id = ? AND issue_key = ?')
    .bindParams(decisionId, issueKey)
    .execute();
}

/** Most recently updated decisions that are still current (for pickers). */
export async function listRecentDecisions(limit = 50) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d
       WHERE d.status IN ('accepted', 'proposed')
       ORDER BY d.updated_at DESC LIMIT ${Math.min(Math.max(Number(limit) || 50, 1), 100)}`
    )
    .execute();
  return result.rows;
}

/** Decisions captured from one Confluence page or Jira work item. */
export async function getDecisionsForSource(sourceType, sourceId) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d
       WHERE d.source_type = ? AND d.source_id = ?
       ORDER BY d.created_at DESC LIMIT 50`
    )
    .bindParams(sourceType, sourceId)
    .execute();
  return result.rows;
}

/** Decisions linked to a Jira work item, plus those captured from it. */
export async function getDecisionsForIssue(issueKey) {
  await ensureSchema();
  const linked = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS}, l.link_type FROM decision_links l
       JOIN decisions d ON d.id = l.decision_id
       WHERE l.issue_key = ?
       ORDER BY d.updated_at DESC LIMIT 50`
    )
    .bindParams(issueKey)
    .execute();
  const captured = await getDecisionsForSource('jira', issueKey);

  // Merge the two lists without duplicates.
  const byId = new Map();
  for (const row of captured) byId.set(row.id, { ...row, link_type: 'source' });
  for (const row of linked.rows) if (!byId.has(row.id)) byId.set(row.id, row);
  return [...byId.values()];
}
