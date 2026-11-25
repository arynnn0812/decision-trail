# Decision Trail — Development Progress Tracker

**Audit date:** 25 November 2026 (IST). **Target submission:** 20 December 2026. **Deadline (as recorded in the project plan):** 22 December 2026, 12:00 PM PST (23 December, 1:30 AM IST). Confirm both on the Codegeist Devpost page.

## Status definitions
- **COMPLETE:** implemented and verified on the live site (see TESTING_AND_ACCEPTANCE.md).
- **PARTIAL:** some implementation exists, but it isn't finished.
- **MISSING:** not implemented.
- **BLOCKED:** cannot proceed because of a dependency (none at present).
- **UNVERIFIED:** implemented, possibly mock-tested, but not observed working on the live site.

## Tracker

| ID | Module | Task | Status | Evidence | Priority | Dependencies | Next Action |
|---|---|---|---|---|---|---|---|
| T01 | Agent | Extract decisions from a page or work item, with evidence quotes | COMPLETE | `actions/getSource.js` `getSource`; agent prompt "Capturing decisions"; (B) 24 Nov | P1 | Rovo enabled | — |
| T02 | Agent | Save confirmed decisions (Rovo confirmation for CREATE) | COMPLETE | `actions/saveDecision.js` `saveDecision`; D-C56494 and D-6D7CF1 exist; (B) 24 Nov confirm dialog | P1 | T03 | — |
| T03 | Data | Forge SQL schema and migrations v001–v004 | COMPLETE | `db/schema.js` `MIGRATIONS`, `ensureSchema`; data persists | P0 | — | — |
| T04 | Platform | One shared installation for Jira and Confluence | COMPLETE | `manifest.yml` `app.compatibility`; Test 4 | P0 | — | Document the install order in the README |
| T05 | Agent | "Why" answers with citations (`search-decisions`) | UNVERIFIED | `actions/searchDecisions.js`; live PASS 23 Nov, but changed on 25 Nov (access filter) | P1 | T28 | Re-run "Why did we choose PostgreSQL?" |
| T06 | Confluence | Byline "Decisions" popup (list, Capture, Ask, Refresh) | COMPLETE | `frontend/byline.jsx`; resolver `getPageDecisions`; (B) 24 Nov | P1 | — | Check the current-first ordering (changed 24 Nov) |
| T07 | Jira | Work item sidebar section (`jira:issueContext`) | COMPLETE | `manifest.yml`; `frontend/panel.jsx`; (B) 24–25 Nov | P1 | — | — |
| T08 | Jira | Link / Unlink decisions from the sidebar | COMPLETE | resolvers `linkDecision`, `unlinkDecision`; (N) 24 Nov; Link as conflict (B) 24 Nov | P1 | — | — |
| T09 | Agent | `link-decision` action (UPDATE, edit permission required) | COMPLETE | `actions/linkDecision.js`; MOBL-58 conflicts link | P1 | — | — |
| T10 | Agent | `get-related-decisions` (linked, drift flags, possibly related) | COMPLETE | `actions/getRelatedDecisions.js`; (B) 25 Nov 15:28 | P1 | — | — |
| T11 | Dedup | Exact duplicate block (fingerprint) | COMPLETE | `db/decisions.js` `fingerprint`, `findByFingerprint`; Test 5 created no records | P1 | — | — |
| T12 | Dedup | Reworded duplicate block (word overlap, same source) | UNVERIFIED | `lib/similarity.js` `isLikelyDuplicate`; `saveDecision.js` `findSimilar`; mock 7/7 | P2 | — | Save a reworded copy via the agent |
| T13 | Dedup | Duplicate message names the replacing decision | UNVERIFIED | `saveDecision.js` lines 69–80; deployed 24 Nov | P1 | — | Re-run Test 5 |
| T14 | Register | Jira global page: list, counts, Show filter | COMPLETE | `frontend/register.jsx` `App`; resolver `getRegister`; Tests 2–3 | P0 | — | — |
| T15 | Register | Keyword search box | UNVERIFIED | `register.jsx` Search; `getRegister` `matchesTerms` | P2 | — | Search "postgres" live |
| T16 | Register | Detail view (fields, work items, history, possible drift) | COMPLETE | `register.jsx` `DecisionDetail`; resolver `getDecision`; (B) 24–25 Nov | P1 | — | Open D-6D7CF1 while a flag is open to see the drift section |
| T17 | Register | Accept / Propose / Reject buttons | UNVERIFIED | resolver `setDecisionStatus`; `db/decisions.js` `setStatus` | P2 | T29 | Click each on a test decision |
| T18 | Register | Superseded-by / duplicate-of | COMPLETE | resolver `supersedeDecision`; `supersede`; Test 3 | P1 | — | — |
| T19 | Register | Decision history (events) | COMPLETE | `decision_events`; `recordEvent`; (B) 24 Nov | P2 | — | Note: history starts 24 Nov 2026 |
| T20 | Confluence | Confluence global page, same data | COMPLETE | `manifest.yml` `confluence:globalPage`; Test 4 | P1 | T04 | — |
| T21 | Drift | Automatic check when a work item is created | COMPLETE | `drift/trigger.js` `onIssueEvent`; MOBL-60 (B) 24 Nov | P1 | — | — |
| T22 | Drift | Automatic check when summary, description, labels or components change | UNVERIFIED | `trigger.js` `touchesWatchedField`; mock pass | P2 | — | Edit a MOBL summary and check the sidebar |
| T23 | Drift | "Check for drift" on demand (older work items) | COMPLETE | resolver `checkDrift`; MOBL-59 and MOBL-60 (B) 24 Nov | P1 | — | — |
| T24 | Drift | Link as conflict / Dismiss / dismissed stays dismissed | COMPLETE | resolvers `linkDrift`, `dismissDrift`; `upsertFlag`; (B) 24 Nov | P1 | — | — |
| T25 | Drift | Sidebar header status ("May conflict", "N related", badge) | COMPLETE | `drift/contextStatus.js` `issueContextStatus`; (B) 24–25 Nov | P1 | — | — |
| T26 | Agent | Drift review verdict with quotes ("Review with Decision Trail") | COMPLETE | agent prompt "Drift" section; (B) 24 Nov | P1 | — | — |
| T27 | Automation | Flow: agent reviews new MOBL work items, comments only on conflict | COMPLETE | Jira Automation flow `01a2122f-…`; MOBL-62 comment, MOBL-63 none (B) 25 Nov | P1 | Owner's Rovo connection; Rovo credits | Export the flow into the repo (T35) |
| T28 | Security | Show decisions only to users who can open their source | UNVERIFIED | `lib/visibility.js` `checkAccess`; used in resolvers, actions, sidebar status; mock 13/13; full-access user (B) 25 Nov | P0 | Second test user | Restricted-user test (T39) |
| T29 | Security | Require edit rights to change a decision's status or supersede it | MISSING | `setDecisionStatus` / `supersedeDecision` only check visibility | P1 | — | Add a permission rule (roadmap P1-3) |
| T30 | Quality | Clear error messages and graceful failures | PARTIAL | Actions return `{error}`; UI shows SectionMessage; but fail-closed access checks show an empty register with no explanation | P2 | — | Show "Some decisions couldn't be checked" when a check fails |
| T31 | Quality | Automated tests in the repository | MISSING | no `tests/`, no `npm test` | P1 | — | Commit the mock tests with `node:test` |
| T32 | Repo | All work committed and backed up to a private remote | PARTIAL | 1 commit; 13 modified + 6 new files uncommitted; no `git remote` | P0 | — | Commit now; push to a private GitHub repo |
| T33 | Docs | README (problem, setup, install order, architecture, permissions, limits) | MISSING | no README; `AGENTS.md` is Forge's template guidance for AI tools | P1 | T32 | Write the README |
| T34 | Docs | LICENSE file matching `package.json` (`"license": "MIT"`) | MISSING | no LICENSE file | P2 | — | Add LICENSE (or change the field) |
| T35 | Docs | Automation flow exported or documented in the repo | MISSING | only exists in site configuration | P1 | T27 | Export the flow as JSON into `docs/automation/` |
| T36 | Demo | Realistic demo data (2–3 pages, several decisions, conflict / implements / why cases) | PARTIAL | 1 page, 3 decisions, MOBL-56 and 58–63 | P1 | — | Build the demo dataset |
| T37 | Demo | Clean up the MOBL-61 comment without a verdict | MISSING | comment posted 25 Nov 15:42 | P1 | Owner's decision (deletion is permanent) | Delete or edit that comment |
| T38 | Release | Production deploy and shareable install link | MISSING | only `-e development` used | P0 | T32 | `forge deploy -e production`, then distribution |
| T39 | Release | Fresh-site install test, including a restricted user | MISSING | — | P0 | T38 | Install on a second site |
| T40 | Submission | Demo video (2025 rules asked for under 5 minutes; confirm the 2026 rules) | MISSING | — | P0 | T36, T38 | Script and record |
| T41 | Submission | Devpost write-up and submission | MISSING | — | P0 | T33, T40 | Draft early; submit by 20 Dec |

## Progress

Counts across all 41 tasks: **COMPLETE 21 · UNVERIFIED 7 · PARTIAL 3 · MISSING 10 · BLOCKED 0**.

| Measure | Definition | Product features (T01–T30, n = 30) | Whole project (T01–T41, n = 41) |
|---|---|---|---|
| Implementation progress | (COMPLETE + UNVERIFIED) ÷ n; PARTIAL and MISSING count as not implemented | 28 / 30 = **93%** | 28 / 41 = **68%** |
| Verified completion | COMPLETE ÷ n | 21 / 30 = **70%** | 21 / 41 = **51%** |

Reading this:
- **The product is largely built.** 28 of its 30 feature tasks are implemented, and 21 of them have been seen working on the live site.
- **The release and submission work is what's left:** backup, README, production install, fresh-site test, demo data, video and Devpost.
- **Seven features need only a short live check** to move from UNVERIFIED to COMPLETE (T05, T12, T13, T15, T17, T22, T28). Most take a few minutes each; T28 needs a second user.
