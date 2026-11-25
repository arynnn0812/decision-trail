/**
 * Data access for decisions, their links to Jira work items, and their
 * history. All values go through bound parameters (?) so user or AI text can
 * never change the SQL itself.
 */
import { sql } from '@forge/sql';
import { randomUUID, createHash } from 'node:crypto';
import { ensureSchema } from './schema';

// Every decision query joins the decision that replaced it (s), so results
// carry a readable superseded_by_ref such as D-3F9A2C instead of a UUID.
const DECISION_COLUMNS = `d.id, d.ref, d.title, d.decision, d.rationale, d.alternatives, d.status,
  d.owner_name, d.decided_on, d.source_type, d.source_id, d.source_url, d.source_title,
  d.project_key, d.space_key, d.tags, d.superseded_by, s.ref AS superseded_by_ref,
  d.created_by, d.created_at, d.updated_at`;
const SUPERSEDED_JOIN = 'LEFT JOIN decisions s ON s.id = d.superseded_by';

export const STATUSES = ['proposed', 'accepted', 'superseded', 'rejected'];

/** Current time in the DATETIME format MySQL/TiDB expects (UTC). */
function now() {
  return new Date().toISOString().slice(0, 19).replace('T', ' ');
}

/** Human-friendly reference such as D-3F9A2C, derived from the UUID. */
function makeRef(id) {
  return `D-${id.replace(/-/g, '').slice(0, 6).toUpperCase()}`;
}

/** Exact-duplicate key: normalised title + source. */
export function fingerprint(title, sourceType, sourceId) {
  const normalised = title.toLowerCase().replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(`${normalised}|${sourceType}|${sourceId}`).digest('hex');
}

// ---------------------------------------------------------------------------
// History
// ---------------------------------------------------------------------------

/** Appends one entry to a decision's history (who did what, when). */
export async function recordEvent(decisionId, event, detail, actor) {
  await ensureSchema();
  await sql
    .prepare(
      `INSERT INTO decision_events (id, decision_id, event, detail, actor_account_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bindParams(randomUUID(), decisionId, event, detail ? String(detail).slice(0, 512) : null, actor ?? null, now())
    .execute();
}

export async function getEvents(decisionId, limit = 30) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT event, detail, actor_account_id, created_at FROM decision_events
       WHERE decision_id = ? ORDER BY created_at DESC LIMIT ${Math.min(Math.max(Number(limit) || 30, 1), 100)}`
    )
    .bindParams(decisionId)
    .execute();
  return result.rows;
}

// ---------------------------------------------------------------------------
// Create and look up
// ---------------------------------------------------------------------------

export async function findByFingerprint(fp) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT d.id, d.ref, d.title, d.status, s.ref AS superseded_by_ref
       FROM decisions d ${SUPERSEDED_JOIN} WHERE d.fingerprint = ?`
    )
    .bindParams(fp)
    .execute();
  return result.rows[0] ?? null;
}

/** Inserts one decision, records a "captured" event, returns id and ref. */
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
  await recordEvent(id, 'captured', d.sourceTitle ? `from ${d.sourceTitle}` : null, d.createdBy);
  return { id, ref };
}

/** One decision by its reference (D-3F9A2C), or null. */
export async function findByRef(ref) {
  await ensureSchema();
  const result = await sql
    .prepare(`SELECT ${DECISION_COLUMNS} FROM decisions d ${SUPERSEDED_JOIN} WHERE d.ref = ?`)
    .bindParams(ref)
    .execute();
  return result.rows[0] ?? null;
}

// ---------------------------------------------------------------------------
// Links to Jira work items
// ---------------------------------------------------------------------------

/** Links a decision to work items. Existing links are left as they are. */
export async function linkIssues(decisionId, issueKeys, linkType, accountId) {
  await ensureSchema();
  for (const issueKey of issueKeys) {
    const result = await sql
      .prepare(
        `INSERT IGNORE INTO decision_links (id, decision_id, issue_key, link_type, created_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .bindParams(randomUUID(), decisionId, issueKey, linkType, accountId, now())
      .execute();
    if (result?.rows?.affectedRows !== 0) {
      await recordEvent(decisionId, 'linked', `${issueKey} (${linkType})`, accountId);
    }
  }
}

/** Removes every link between a decision and a work item. */
export async function unlinkIssue(decisionId, issueKey, accountId) {
  await ensureSchema();
  await sql
    .prepare('DELETE FROM decision_links WHERE decision_id = ? AND issue_key = ?')
    .bindParams(decisionId, issueKey)
    .execute();
  await recordEvent(decisionId, 'unlinked', issueKey, accountId);
}

export async function getLinks(decisionId) {
  await ensureSchema();
  const result = await sql
    .prepare(
      'SELECT issue_key, link_type, created_at FROM decision_links WHERE decision_id = ? ORDER BY created_at DESC'
    )
    .bindParams(decisionId)
    .execute();
  return result.rows;
}

/** Every link as (decision_id, issue_key), for per-user counts. */
export async function listAllLinks() {
  await ensureSchema();
  const result = await sql
    .prepare('SELECT DISTINCT decision_id, issue_key FROM decision_links LIMIT 5000')
    .execute();
  return result.rows;
}

// ---------------------------------------------------------------------------
// Search and lists
// ---------------------------------------------------------------------------

/** Escapes LIKE wildcards so a search for "100%" is taken literally. */
function escapeLike(term) {
  return term.replace(/[\\%_]/g, (ch) => `\\${ch}`);
}

/** SQL condition matching any term in title, decision, rationale or tags. */
function termCondition(terms, params) {
  const perTerm = terms.map(
    () => "(LOWER(d.title) LIKE ? OR LOWER(d.decision) LIKE ? OR LOWER(COALESCE(d.rationale, '')) LIKE ? OR LOWER(COALESCE(d.tags, '')) LIKE ?)"
  );
  for (const term of terms) {
    const like = `%${escapeLike(term)}%`;
    params.push(like, like, like, like);
  }
  return `(${perTerm.join(' OR ')})`;
}

/**
 * Keyword search for the agent. SQL narrows the candidates; JavaScript ranks
 * them, weighting title and tag matches higher.
 */
export async function searchDecisions({ terms, projectKey, limit }) {
  await ensureSchema();
  const conditions = ["d.status <> 'rejected'"];
  const params = [];
  if (terms.length) conditions.push(termCondition(terms, params));
  if (projectKey) {
    conditions.push('d.project_key = ?');
    params.push(projectKey);
  }

  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d ${SUPERSEDED_JOIN}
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

/** Most recently updated decisions that are still current (for pickers). */
export async function listRecentDecisions(limit = 50) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d ${SUPERSEDED_JOIN}
       WHERE d.status IN ('accepted', 'proposed')
       ORDER BY d.updated_at DESC LIMIT ${Math.min(Math.max(Number(limit) || 50, 1), 100)}`
    )
    .execute();
  return result.rows;
}

/**
 * The register: decisions filtered by status group and keywords, newest
 * first (at most 500). Callers filter by what the user may see.
 */
export async function listDecisions({ statuses, terms } = {}) {
  await ensureSchema();
  const conditions = [];
  const params = [];
  if (statuses?.length) {
    conditions.push(`d.status IN (${statuses.map(() => '?').join(', ')})`);
    params.push(...statuses);
  }
  if (terms?.length) conditions.push(termCondition(terms, params));
  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d ${SUPERSEDED_JOIN}
       ${where}
       ORDER BY d.updated_at DESC LIMIT 500`
    )
    .bindParams(...params)
    .execute();
  return result.rows;
}

/** True if any term appears in the title, decision, rationale or tags (same rule as the SQL search). */
export function matchesTerms(row, terms) {
  if (!terms?.length) return true;
  const text = `${row.title ?? ''} ${row.decision ?? ''} ${row.rationale ?? ''} ${row.tags ?? ''}`.toLowerCase();
  return terms.some((t) => text.includes(t));
}

/** Decisions captured from one Confluence page or Jira work item. */
export async function getDecisionsForSource(sourceType, sourceId) {
  await ensureSchema();
  const result = await sql
    .prepare(
      `SELECT ${DECISION_COLUMNS} FROM decisions d ${SUPERSEDED_JOIN}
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
       ${SUPERSEDED_JOIN}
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

/** Decisions that a given decision replaced. */
export async function getReplaced(decisionId) {
  await ensureSchema();
  const result = await sql
    .prepare(
      'SELECT ref, title, source_type, source_id FROM decisions WHERE superseded_by = ? ORDER BY updated_at DESC'
    )
    .bindParams(decisionId)
    .execute();
  return result.rows;
}

// ---------------------------------------------------------------------------
// Status changes
// ---------------------------------------------------------------------------

/** Sets accepted, proposed or rejected (clears any "superseded by"). */
export async function setStatus(decisionId, status, actor) {
  await ensureSchema();
  await sql
    .prepare('UPDATE decisions SET status = ?, superseded_by = NULL, updated_at = ? WHERE id = ?')
    .bindParams(status, now(), decisionId)
    .execute();
  await recordEvent(decisionId, 'status', status, actor);
}

/**
 * Marks oldId as superseded by newId. reason is "superseded" (a newer
 * decision replaced it) or "duplicate" (the same decision captured twice).
 */
export async function supersede(oldId, newDecision, reason, actor) {
  await ensureSchema();
  await sql
    .prepare("UPDATE decisions SET status = 'superseded', superseded_by = ?, updated_at = ? WHERE id = ?")
    .bindParams(newDecision.id, now(), oldId)
    .execute();
  const detail = reason === 'duplicate' ? `duplicate of ${newDecision.ref}` : `superseded by ${newDecision.ref}`;
  await recordEvent(oldId, reason === 'duplicate' ? 'duplicate' : 'superseded', detail, actor);
}
