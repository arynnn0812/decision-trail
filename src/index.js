/**
 * Entry point. Every handler named in manifest.yml (index.<name>) is exported here.
 *
 * - getSource / saveDecision / searchDecisions / getRelatedDecisions / linkDecision:
 *   Rovo actions (the agent's tools)
 * - uiResolver: backend for the Confluence byline and Jira issue panel
 * - runMigrations: creates or upgrades the Forge SQL tables
 */
export { getSource } from './actions/getSource';
export { saveDecision } from './actions/saveDecision';
export { searchDecisions } from './actions/searchDecisions';
export { getRelatedDecisions } from './actions/getRelatedDecisions';
export { linkDecision } from './actions/linkDecision';
export { uiResolver } from './resolvers';
export { runMigrations } from './db/schema';
