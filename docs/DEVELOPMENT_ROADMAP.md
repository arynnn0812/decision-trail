# Decision Trail — Prioritized Development Roadmap

**Audit date:** 25 November 2026 (IST). **Target submission:** 20 December 2026, which leaves 25 days.
**Principle:** finish and prove the existing product. No new features are planned until P0 and P1 are done.

Task IDs (Txx) refer to PROJECT_PROGRESS_TRACKER.md. Finding IDs (H1, M2…) refer to the security audit in PROJECT_AUDIT_WORKSHEET.md §25.

---

## P0 — Critical: without these, the demo or the submission is at risk

### P0-1 Commit and back up the code (T32)
- **Objective:** no work can be lost. Today 13 modified and 6 new files exist only on one laptop, and there is no git remote.
- **Files:** the whole repo. Add nothing new except, optionally, a `.gitattributes`.
- **Approach:** `git add -A && git commit -m "Batch B, drift detection, permissions, Automation support"`. Create a **private** GitHub repo, `git remote add origin …` and `git push -u origin master`. Make it public only when the README is ready, if the Codegeist rules require a public repo.
- **Dependencies:** a GitHub account.
- **Acceptance criteria:** `git status` is clean, and `git log origin/master` shows the commit.
- **Testing:** clone into a temporary folder, then run `npm ci` and `forge lint`.

### P0-2 Regression check of the demo path after the permissions change (T05, T13)
- **Objective:** the two things every demo shows, capturing decisions and answering "why", must work on today's build.
- **Files:** none (verification only). If they fail: `src/actions/searchDecisions.js`, `src/actions/saveDecision.js`, `src/lib/visibility.js`.
- **Approach:** re-run Test 5 on "Payments service: architecture notes" (expect D-C56494 and **D-6D7CF1** named as already recorded, and no new records). Then ask "Why did we choose PostgreSQL?" (expect D-C56494 with its rationale and source link).
- **Dependencies:** none.
- **Acceptance criteria:** both answers are correct; register counts unchanged (2 accepted, 1 superseded); `forge logs` shows no errors.
- **Testing:** browser, plus `forge logs -e development --limit 200`.

### P0-3 Production build and install link (T38)
- **Objective:** judges can install the app on their own site.
- **Files:** `manifest.yml` (no change expected).
- **Approach:**
  1. `forge deploy -e production`.
  2. Enable sharing for the production environment in the Forge developer console to get an install link. Confirm the exact steps in the current Forge docs.
  3. Write the install order in the README: Jira first, then connect Confluence. That order is required by `app.compatibility`.
  4. A site can hold only one installation of an app. Keep using the development install on `one-atlas-jjmc` for the demo, and test production on a second site (P0-4).
- **Dependencies:** P0-1.
- **Acceptance criteria:** the install link installs into Jira, Confluence can be connected, and all four UI entry points and the agent appear.
- **Testing:** P0-4.

### P0-4 Fresh-site install and restricted-user test (T39, T28)
- **Objective:** prove the judges' path, and prove the main security claim (people only see decisions from sources they can open).
- **Files:** none expected. If something fails: `src/lib/visibility.js`, `src/resolvers/index.js`.
- **Approach:**
  1. Create or use a second free developer site and install from the link.
  2. Create a restricted page and a restricted project.
  3. Capture one decision from each, as an admin.
  4. Invite a second user who can't see them.
  5. As that user, check the register, the sidebar on a shared work item, and agent search and related decisions.
- **Dependencies:** P0-3, a second Atlassian account.
- **Acceptance criteria:**
  - The restricted user sees neither decision, and the counts exclude them.
  - Opening their refs says "doesn't exist, or comes from a page or work item you can't open".
  - The sidebar shows "N more linked decisions come from pages or work items you can't open" where relevant.
  - The agent never mentions them.
- **Testing:** browser as both users; record screenshots as evidence for the README.

---

## P1 — Essential hackathon requirements

### P1-1 Live-verify the remaining UNVERIFIED features (T12, T15, T17, T22)
- **Objective:** turn "implemented" into "verified" before showing them.
- **Approach (about 30 minutes):**
  - Have the agent save a reworded copy of D-C56494 (expect "This looks like D-C56494…").
  - Search "fargate" in the register.
  - Use Mark proposed and then Mark accepted on a test decision.
  - Edit MOBL-63's description to mention MongoDB for payments, then check its sidebar shows "May conflict".
- **Acceptance criteria:** each behaves as described in TESTING_AND_ACCEPTANCE.md, and the tracker statuses are updated.

### P1-2 Require edit rights to change a decision's status (T29, finding H1)
- **Objective:** a viewer can't reject, supersede or mark a decision as a duplicate.
- **Files:** `src/resolvers/index.js` (`setDecisionStatus`, `supersedeDecision`), `src/lib/atlassian.js` (new helper), `src/frontend/register.jsx` (disable the buttons and explain why).
- **Approach (simplest rule that respects Atlassian permissions):**
  - Allow the change only if the user can **edit** the decision's source: `EDIT_ISSUES` for a Jira source (existing `canEditIssue`), or permission to update the page for a Confluence source.
  - For pages, use Confluence's content permission check (`POST /wiki/rest/api/content/{id}/permission/check` with `operation: update` for the current user). This may need an extra read scope; check the docs before adding scopes.
  - If no reliable page check is available, fall back to "the creator of the decision or a Jira admin". Document the rule in the README.
- **Dependencies:** none.
- **Acceptance criteria:** a user without edit rights gets "You need edit access to the source to change this decision", and the history only records allowed changes.
- **Testing:** a mock test, plus the restricted user from P0-4.

### P1-3 Put the existing tests in the repository (T31)
- **Objective:** one command checks the logic before every deploy.
- **Files:** new `tests/` folder (`similarity.test.js`, `drift.test.js`, `saveDecision.test.js`, `visibility.test.js`, `resolvers.test.js`), `tests/mocks/` (fake `@forge/sql`, `@forge/api`, `@forge/resolver`), `package.json` (`"test"` script), optionally `esbuild` as a dev dependency.
- **Approach:** re-create the development mock tests with Node's built-in `node:test`. Bundle with esbuild aliases, as was done during development.
- **Acceptance criteria:** `npm test` passes, covering at least the cases listed in TESTING_AND_ACCEPTANCE.md §3.
- **Testing:** run it locally before each `forge deploy`.

### P1-4 README, LICENSE and the Automation recipe (T33, T34, T35)
- **Objective:** judges understand the app in 2 minutes and can reproduce everything.
- **Files:** new `README.md`, `LICENSE`, `docs/automation/decision-trail-review.json` (exported flow) and `docs/automation/README.md`, plus `docs/` screenshots.
- **Approach:**
  - **README:** problem, what it does, architecture diagram (from TECHNICAL_ARCHITECTURE.md), install order, permissions model and its limits, how the AI is used and kept safe, the known limitations in worksheet §24, and a demo script.
  - **Automation:** export the flow from Jira → Automation, and document the prompt, condition and comment. Note that it needs the installer's own Rovo connection and uses Rovo credits.
- **Acceptance criteria:** a person new to the project can install the app and set up the flow from the README alone.

### P1-5 Demo dataset and cleanup (T36, T37)
- **Objective:** a realistic, clean story for the video.
- **Files:** none (site content).
- **Approach:**
  1. Delete or edit the MOBL-61 comment that has no verdict. Deletion is permanent; the owner decides.
  2. Add 2 Confluence pages, for example "Mobile app: authentication decisions" and "Payments: refunds design review", with 4–6 decisions including one rejected and one superseded.
  3. Add Jira work items that show:
     - a conflict, picked up by the automatic flag and the Automation comment
     - an implementation, linked as "implements"
     - a "why" question answered from a decision
  4. Link MOBL-59 to D-6D7CF1 as "implements".
- **Acceptance criteria:** the register shows a mix of statuses, and each demo step works first time.

### P1-6 Demo video (T40)
- **Objective:** show the full loop in under 5 minutes. That was the Codegeist 2025 limit; check the 2026 rules.
- **Suggested script:**
  1. The problem (0:20).
  2. Capture from a page (0:50).
  3. The register (0:30).
  4. A new Jira work item is flagged automatically, with the Automation comment (1:00).
  5. Review with Decision Trail, then link as conflict (0:40).
  6. Ask "why" (0:30).
  7. Permissions and safety (0:30).
- **Acceptance criteria:** under the time limit, public link, matches the submitted build.

### P1-7 Devpost submission (T41)
- **Objective:** a complete submission by 20 December, ahead of the deadline.
- **Approach:** draft early from the README. Include the install link, repo link, video, the categories or bonus tracks entered (the plan targets the agents track; confirm 2026 names), and the testing notes.
- **Acceptance criteria:** every required field is filled; a second person proofreads it.

---

## P2 — Product quality and reliability

| ID | Objective | Files | Approach | Acceptance criteria |
|---|---|---|---|---|
| P2-1 | Faster register (about 10–15 s on first load on 25 Nov) | `src/lib/visibility.js`, `src/resolvers/index.js` | Run bulkfetch and page-check chunks in parallel (`Promise.all`, capped at about 4); only check links and flags for decisions on the current page of results; add paging (50 rows) | Register usable in < 4 s with 200 decisions |
| P2-2 | Permission fallback fails closed (finding M2) | `src/lib/atlassian.js` `canEditIssue` | If `mypermissions` fails, return `false` and log, rather than falling back to a view check | Mock test: API error → link refused |
| P2-3 | Explain empty results when access checks fail (T30) | `visibility.js` (return a `degraded` flag), `register.jsx`, `panel.jsx` | Show a warning: "Some decisions couldn't be checked right now and are hidden" | Mock test with failing checks shows the warning |
| P2-4 | Small hygiene items (L1–L3, L5, duplicated helpers) | `actions/getSource.js`, `lib/validate.js`, `lib/visibility.js`, `db/*.js` | Remove the day-1 debug log; apply `cleanUrl` to stored source URLs; drop the blog-post check (or add the `read:blogpost:confluence` scope and support blog posts); share one `now()` helper | `npm test` passes; no behaviour change |
| P2-5 | Retry a ref collision (L4) | `db/decisions.js` `insertDecision` | On a unique-key error for `ref`, generate a new UUID and retry up to 3 times | Mock test forces a collision |
| P2-6 | Limit the drift trigger to relevant projects (M5) | `drift/trigger.js`, `drift/check.js` | Skip events from projects with no decisions and no links (a cached set); optionally add a project allow-list setting | Events from other projects make 0 DB/API calls |
| P2-7 | Flag counts only for current decisions (L10) | `db/drift.js` `listOpenFlags` | Join decisions and keep `status = 'accepted'` | Superseded decisions show no drift count |

---

## P3 — Advanced improvements and future scope (after submission)

| ID | Idea | Why it matters |
|---|---|---|
| P3-1 | Re-scan open work items when a decision is accepted | Today drift is only checked when a work item changes, or on demand |
| P3-2 | Duplicate detection across sources | The same decision captured from two pages becomes two records |
| P3-3 | Override for a wrongly blocked "reworded duplicate" | `save-decision` is at Rovo's 10-input limit; would need a second action or a register "save anyway" |
| P3-4 | Blog posts and inline comments as sources | Wider capture coverage |
| P3-5 | Explicit `duplicate` status | Clearer than "superseded + history event" |
| P3-6 | Paging and limits shown in the UI (L8) | Lists cap at 50–500 rows without saying so |
| P3-7 | Notify the decision owner when drift is linked as a conflict | Closes the loop with the person who decided |
| P3-8 | Marketplace readiness: privacy statement, data deletion on uninstall, admin settings | Production use |
