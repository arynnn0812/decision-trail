/**
 * Database schema for Decision Trail (Forge SQL, MySQL-compatible TiDB).
 *
 * Forge SQL tracks which migrations already ran on each installation, so
 * running them again only applies new ones. Every statement is idempotent
 * (CREATE TABLE IF NOT EXISTS) so retries are safe.
 *
 * Notes from the Forge SQL limits:
 * - No foreign keys, so relationships are plain columns we join on.
 * - Avoid AUTO_INCREMENT, so ids are UUID strings created in code.
 */
import { migrationRunner } from '@forge/sql';

const MIGRATIONS = [
  [
    'v001_create_decisions',
    `CREATE TABLE IF NOT EXISTS decisions (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      ref VARCHAR(16) NOT NULL,
      title VARCHAR(255) NOT NULL,
      decision TEXT NOT NULL,
      rationale TEXT,
      alternatives TEXT,
      status VARCHAR(20) NOT NULL,
      owner_name VARCHAR(255),
      decided_on VARCHAR(10),
      source_type VARCHAR(20) NOT NULL,
      source_id VARCHAR(64) NOT NULL,
      source_url VARCHAR(1024),
      source_title VARCHAR(255),
      project_key VARCHAR(64),
      space_key VARCHAR(64),
      tags VARCHAR(512),
      superseded_by VARCHAR(36),
      fingerprint VARCHAR(64) NOT NULL,
      created_by VARCHAR(128),
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      UNIQUE KEY uq_decisions_ref (ref),
      UNIQUE KEY uq_decisions_fingerprint (fingerprint),
      KEY idx_decisions_source (source_type, source_id),
      KEY idx_decisions_project (project_key)
    )`,
  ],
  [
    'v002_create_decision_links',
    `CREATE TABLE IF NOT EXISTS decision_links (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      decision_id VARCHAR(36) NOT NULL,
      issue_key VARCHAR(64) NOT NULL,
      link_type VARCHAR(20) NOT NULL,
      created_by VARCHAR(128),
      created_at DATETIME NOT NULL,
      UNIQUE KEY uq_links (decision_id, issue_key, link_type),
      KEY idx_links_issue (issue_key)
    )`,
  ],
  [
    'v003_create_drift_flags',
    `CREATE TABLE IF NOT EXISTS drift_flags (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      issue_key VARCHAR(64) NOT NULL,
      decision_id VARCHAR(36) NOT NULL,
      score DOUBLE NOT NULL,
      matched_terms VARCHAR(512),
      status VARCHAR(20) NOT NULL,
      created_at DATETIME NOT NULL,
      updated_at DATETIME NOT NULL,
      UNIQUE KEY uq_flags (issue_key, decision_id),
      KEY idx_flags_issue_status (issue_key, status)
    )`,
  ],
  [
    'v004_create_decision_events',
    `CREATE TABLE IF NOT EXISTS decision_events (
      id VARCHAR(36) NOT NULL PRIMARY KEY,
      decision_id VARCHAR(36) NOT NULL,
      event VARCHAR(32) NOT NULL,
      detail VARCHAR(512),
      actor_account_id VARCHAR(128),
      created_at DATETIME NOT NULL,
      KEY idx_events_decision (decision_id, created_at)
    )`,
  ],
];

// Register every migration once, in order. The app keeps this as its single
// migrationRunner definition, as the Forge docs recommend.
for (const [name, ddl] of MIGRATIONS) {
  migrationRunner.enqueue(name, ddl);
}

/** Applies any migrations that have not run yet. Returns their names. */
export async function applyMigrations() {
  return migrationRunner.run();
}

// Cache the promise so each function container checks the schema only once.
let schemaReady = null;

/**
 * Call before any query. On a fresh install the install trigger normally
 * creates the tables first; this is a safety net (for example while using
 * forge tunnel, or if the trigger has not run yet).
 */
export function ensureSchema() {
  if (!schemaReady) {
    schemaReady = applyMigrations().catch((error) => {
      schemaReady = null; // allow a retry on the next call
      throw error;
    });
  }
  return schemaReady;
}

/** Handler for the install/upgrade trigger and the hourly scheduled trigger. */
export async function runMigrations() {
  try {
    const applied = await applyMigrations();
    // Stay quiet when there is nothing to do, so the hourly check doesn't flood the logs.
    if (applied.length) console.log(`Decision Trail migrations applied: ${applied.join(', ')}`);
  } catch (error) {
    console.error('Decision Trail migrations failed', error);
  }
}
