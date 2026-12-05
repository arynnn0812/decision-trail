/**
 * Entry point. Every handler named in manifest.yml (index.<name>) is exported here.
 *
 * - getSource / saveDecision / searchDecisions / getRelatedDecisions / linkDecision:
 *   Rovo actions (the agent's tools)
 * - uiResolver: backend for the byline, issue panel and Decision Register
 * - runMigrations: creates or upgrades the Forge SQL tables
 * - onIssueEvent: Jira trigger that checks work items for decision drift
 * - reportStoredAccounts: weekly personal-data report required by Atlassian
 */
export { getSource } from './actions/getSource';
export { saveDecision } from './actions/saveDecision';
export { searchDecisions } from './actions/searchDecisions';
export { getRelatedDecisions } from './actions/getRelatedDecisions';
export { linkDecision } from './actions/linkDecision';
export { uiResolver } from './resolvers';
export { runMigrations } from './db/schema';
export { onIssueEvent } from './drift/trigger';
export { issueContextStatus } from './drift/contextStatus';
export { reportStoredAccounts } from './privacy/report';
