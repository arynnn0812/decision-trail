# Decision Trail — Testing and Acceptance

**Audit date:** 25 November 2026 (IST)
**Site:** `one-atlas-jjmc.atlassian.net` (development environment), Jira project Mobile Dev (`MOBL`), Confluence space `MSD`, test page "Payments service: architecture notes" (page ID 3342337).

## How to read this document

| Result | Meaning |
|---|---|
| **PASS** | Observed on the live site in the browser, at the date and time given. |
| **PASS (with note)** | Observed, but something about it differs from the scenario wording, or has changed since. |
| **PARTIAL** | Part of the expected outcome was observed, and part was not, or was different. |
| **UNVERIFIED** | Code exists (and may have mock tests), but it has not been observed on the live site. |
| **NOT RUN** | No test of any kind yet. |

Evidence sources:
- **(B)** browser observation during this engagement (screenshots or page text read by the assistant), with the time in IST
- **(N)** earlier verification recorded in the engagement's session notes (22–24 Nov), not re-observed during this audit
- **(M)** mock tests: the real source bundled with fake Forge SQL / REST modules and run in Node. These scripts are **not in the repository** (see gap G1).

---

## 1. Hackathon acceptance scenarios

### Test 1 — Jira issue panel (MOBL-58)
- **Expected:** the status label shows the complete word "accepted", and the decision title is on its own line under the status.
- **Result: PASS (with note).**
- **Evidence:**
  - (B) 24 Nov ~17:09 IST: MOBL-58 showed "accepted D-C56494" on one line and "Use PostgreSQL for the payments service" on the next. Also re-checked in a narrower column the same day.
  - (B) 25 Nov 15:21 IST: after the panel moved to the right-hand sidebar (`jira:issueContext`), MOBL-60's expanded section showed the same layout ("accepted D-6D7CF1", title on its own line), and MOBL-58's collapsed header showed a "1" badge.
- **Note:** The panel is no longer a `jira:issuePanel`. Since 24 Nov ~17:28 it is the work item sidebar section "Decision Trail" (`manifest.yml` → `jira:issueContext`). The same component (`DecisionRow` in `src/frontend/shared.jsx`) renders both. MOBL-58's *expanded* sidebar section has not been re-opened since the move.
- **Code:** `src/frontend/shared.jsx` → `StatusLozenge` (`maxWidth={120}`) and `DecisionRow` (lozenge + ref on line 1, title on line 2).

### Test 2 — Jira Decision Trail app (Apps → Decision Trail)
- **Expected:** three decision records are initially visible, and a Show filter is available.
- **Result: PASS (with note).**
- **Evidence:** (B) 24 Nov ~17:11 IST: the register listed D-49CE2A, D-6D7CF1 and D-C56494 under "Current (accepted and proposed)", with the summary "3 accepted · 0 proposed · 0 superseded · 0 rejected". The Show filter offers Current, Accepted, Proposed, Superseded, Rejected and All decisions.
- **Note:** After Test 3 (by design), "Current" now shows **2** decisions. (B) 25 Nov 15:20 IST: "2 accepted · 0 proposed · 1 superseded · 0 rejected". To see three again, choose "All decisions".
- **Code:** `src/frontend/register.jsx` → `App`, `FILTERS`; `src/resolvers/index.js` → `getRegister`.

### Test 3 — Duplicate decision management (D-49CE2A)
- **Expected:** open D-49CE2A, select D-6D7CF1 in "Replaced by, or duplicate of", click "Duplicate of selected". Current then contains two decisions, and Superseded contains D-49CE2A.
- **Result: PASS.**
- **Evidence:** (B) 24 Nov ~17:13 IST.
  - The success message read "D-49CE2A is now marked as a duplicate of D-6D7CF1". The lozenge changed to "superseded · Replaced by D-6D7CF1", and history recorded "2026-11-24 11:39 UTC · Marked as duplicate of D-6D7CF1".
  - The Current view showed 2 decisions, and the Superseded filter showed only D-49CE2A.
  - (B) 25 Nov 15:20 IST: the counts were still 2 accepted and 1 superseded.
- **Code:** `register.jsx` → `DecisionDetail.change('supersedeDecision', …)`; `resolvers/index.js` → `supersedeDecision`; `db/decisions.js` → `supersede`.

### Test 4 — Confluence Decision Trail app
- **Expected:** Confluence shows the same decision data as Jira.
- **Result: PASS.**
- **Evidence:** (B) 24 Nov ~17:15 IST.
  - The Confluence global page (`/wiki/apps/<app>/<env>/decision-trail`) showed "2 accepted · 0 proposed · 1 superseded · 0 rejected" with D-6D7CF1 and D-C56494.
  - Opening D-C56494 showed every field, plus "MOBL-58 · conflicts". That confirms the Jira access check also works when called from Confluence.
- **Code:** `manifest.yml` → `confluence:globalPage` with the same `register-ui` resource and `ui-resolver`; `app.compatibility` gives one shared installation, so one database.

### Test 5 — Duplicate capture prevention ("Payments service: architecture notes")
- **Expected:** "Capture the decisions from this page" makes the agent recognise D-C56494 and D-6D7CF1 as already recorded, and it creates no duplicate records.
- **Result: PARTIAL.**
- **Evidence:** (B) 24 Nov ~17:17 IST. The agent found 2 decisions; the tester said "Save both" and confirmed Rovo's review dialog. The agent then replied: "Use PostgreSQL for the payments service: Already exists as **D-C56494**" and "Deploy service on AWS ECS Fargate: Already exists as **D-49CE2A**".
  - **No new records were created** (verified: counts unchanged, see the 25 Nov register).
  - The second decision was reported as **D-49CE2A** (the superseded duplicate), not D-6D7CF1. The exact-title fingerprint matched the old copy.
- **Fix:** `saveDecision.js` now returns the replacing decision's ref when the fingerprint match is superseded ("…recorded as D-49CE2A, which has been replaced by D-6D7CF1"). It was deployed on 24 Nov (~17:17) but **has not been re-run**. Re-running Test 5 is the next step.
- **Also unverified live:** the *reworded* duplicate check (`lib/similarity.js` → `isLikelyDuplicate`). In Test 5 both titles matched exactly, so only the fingerprint path ran.

### Test 6 — Automated conflict detection (Jira Automation + Rovo)
- **Expected:** a new work item triggers a Rovo agent review. It comments only when a possible conflict is found; no comment otherwise; the comment explains the decision and the conflict.
- **Result: PASS (after one fix). It is implemented, not just planned.**
- **What exists:**
  - A Jira Automation flow, "Decision Trail: review new work items for decision conflicts" (enabled, scope Mobile Dev). It is site configuration, **not in the repository**.
  - The agent action it relies on, `get-related-decisions` (in the repository).
  - A separate in-app automatic check (`drift-trigger`) that raises sidebar warnings. That one needs no Automation.
- **Evidence:** (B) 25 Nov 2026, IST.
  - **15:42 — MOBL-61** "Store refund records in MongoDB": the flow ran and the agent's answer (audit log) was correct ("D-C56494 · Use PostgreSQL for the payments service" / "new MongoDB collection" / change the work item or revisit the decision with Priya Sharma). The **posted comment had no verdict**, though: the template used `{{agentResponse.replace(...)}}`, which came out empty. That is a defect.
  - **Fix (15:44):** the agent now starts its reply with "Possible conflict with a recorded decision", the condition checks for that line, and the comment posts `{{agentResponse}}` unchanged.
  - **15:45 — MOBL-62** "Move payments webhooks to a self-managed Kubernetes cluster": a comment by "Decision Trail" read "Possible conflict with a recorded decision. D-6D7CF1 · Deploy payments service on AWS ECS Fargate / 'Run the payments webhook workers on our own Kubernetes cluster' / Revisit the decision with its owner." The audit log shows "Success", 3 steps.
  - **15:45 — MOBL-63** "Add dark mode to the mobile settings screen": **no comment**. The audit log shows "Success", 2 steps (the condition stopped it).
- **Open items:** the MOBL-61 comment still shows no verdict; the flow isn't exported to the repo; it runs on the developer's personal Rovo connection and uses Rovo credits.

---

## 2. Other functionality verified on the live site

| # | Check | Result | Evidence |
|---|---|---|---|
| V1 | Agent extracts decisions with evidence quotes and asks before saving | PASS | (N) 23 Nov; (B) 24 Nov ~17:16 listing with quotes and "Which of these should I save?" |
| V2 | Rovo confirmation dialog before CREATE (save-decision) | PASS | (B) 24 Nov ~17:17 "Please review … Confirm selected" |
| V3 | "Why" answers cite decisions with source links | PASS before the permissions change; **UNVERIFIED since** | (N) 23 Nov. `search-decisions` now filters by access (25 Nov); not re-run live. |
| V4 | Agent link-decision (UPDATE) links MOBL-58 to D-C56494 as conflicts | PASS | (N) 23–24 Nov; MOBL-58 still shows "conflicts" (B) 25 Nov |
| V5 | Sidebar picker Link / Unlink | PASS (old panel) | (N) 24 Nov, MOBL-59 ↔ D-6D7CF1 linked then unlinked; same component now in the sidebar |
| V6 | Drift flag raised automatically on create | PASS | (B) 24 Nov ~17:20: MOBL-60 "Set up Kubernetes cluster for payments" → "May go against D-6D7CF1 … mentions kubernetes, which this decision chose against" |
| V7 | "Review with Decision Trail" gives a verdict with quotes | PASS | (B) 24 Nov ~17:21: "Verdict: Goes against", quoted description, next steps, offer to link |
| V8 | Register Drift column | PASS | (B) 24 Nov ~17:22: D-6D7CF1 "1 open" |
| V9 | Sidebar header status | PASS | (B) 24 Nov ~17:29: MOBL-60 "May conflict"; MOBL-58 "1" badge; (B) 25 Nov 15:21 "View · 1" |
| V10 | Check for drift (on demand) | PASS | (B) 24 Nov: MOBL-60 "Found 1 possible drift."; MOBL-59 (created before the feature) → "May relate to D-6D7CF1" |
| V11 | Link as conflict from a drift warning | PASS | (B) 24 Nov: warning removed, D-6D7CF1 linked as "conflicts" on MOBL-60 |
| V12 | Dismiss, and the flag stays dismissed after a re-check | PASS | (B) 24 Nov: MOBL-59 dismissed → re-check → "No drift found against accepted decisions." |
| V13 | Narrow-column layout (wrapping) | PASS | (B) 24 Nov ~17:30: text and all three buttons fit in the sidebar |
| V14 | Permissions build still shows everything for a full-access user | PASS | (B) 25 Nov 15:20–15:22: register, detail, sidebar, agent all as before |
| V15 | Agent lists "D-ref · Title" first; superseded decisions not suggested | PASS | (B) 25 Nov 15:28 on MOBL-60 |
| V16 | Byline lists the page's decisions | PASS | (B) 24 Nov ~17:16 (3 decisions listed; superseded one showed first, which has since been changed) |

---

## 3. Mock tests run during development (not in the repository)

These ran in the assistant's sandbox against the real `src/` code with fake `@forge/sql`, `@forge/api` and `@forge/resolver`. They show the logic works; they don't prove behaviour on Atlassian's servers.

| Area | Cases | Result |
|---|---|---|
| Reworded duplicates (`lib/similarity.js`) | 7 realistic pairs: 3 should match (Fargate reworded, Postgres reworded, Postgres recapture), 4 should not (Postgres vs Fargate, payments vs analytics, MySQL vs PostgreSQL same service, Redis vs Postgres) | 7/7 as expected |
| Drift matcher (`lib/drift.js`) | 7 work items vs the 2 real decisions | MongoDB-for-payments and Kubernetes-for-payments → conflict; PostgreSQL index and Fargate CPU → related; login colour, refund API, MongoDB for analytics → none |
| save-decision paths | reworded duplicate blocked and pointing to the current decision; a different decision saved | pass |
| Register and supersede guards | self-supersede refused; duplicate-of writes the right UPDATE and event; invalid status refused | pass |
| Drift trigger | status-only update ignored (0 API calls); create → flag stored, read as app; dismissed flag not reopened after a summary edit | pass |
| Sidebar header status | conflict → "May conflict"; related → "1 related"; linked only → badge; nothing → `{}`; bad key → `{}` | pass |
| Permission filtering (restricted user who sees page 111, MOBL-1 and MOBL-2 only) | register, counts, search, detail, links, history, replaces, candidates, panel, agent search, agent related, agent link, status change, supersede, sidebar header, fail-closed | 13/13 behaved as designed |

---

## 4. Gaps in testing

| ID | Gap | Risk | How to close |
|---|---|---|---|
| G1 | No automated tests in the repository (`tests/` does not exist; `package.json` has no test script) | Regressions go unnoticed before the demo | Commit the mock tests (Node built-in `node:test`) and add `npm test` |
| G2 | Restricted-user behaviour never observed live | The main security feature is unproven on Atlassian's servers | Invite a second user without access to one page or project and repeat the register, sidebar and agent checks |
| G3 | Test 5 not re-run after the "points to replacement" fix | Wording may still name D-49CE2A | Re-run Test 5 |
| G4 | Reworded-duplicate check never triggered live | False positives or negatives unknown in practice | Ask the agent to save a reworded copy of an existing decision |
| G5 | Accept / Propose / Reject buttons never clicked live | Unknown UI or permission issues | Click each on a test decision, then restore |
| G6 | Register keyword search never used live | Unknown | Search "postgres", "fargate" |
| G7 | Drift trigger on *update* (watched fields) never observed live | Flags may go stale | Edit MOBL-63's summary to mention MongoDB and payments |
| G8 | Agent "why" answer not re-run after the permissions change | Regression risk | Ask "Why did we choose PostgreSQL?" on the page |
| G9 | No load or performance test | The register took about 10–15 s to show data on its first load on 25 Nov; unknown with hundreds of decisions | Seed ~200 decisions on a test site and time it |
| G10 | Rovo disabled / error paths | User-facing messages unverified | Use a site without Rovo, or watch an error |
| G11 | Blog posts as a source | Capture reads the v2 *pages* API only; blog posts likely fail | Decide: document as unsupported, or add support |
| G12 | Fresh-site install (judges' path) never done | Install may fail for judges | Install on a second developer site from the production environment |

---

## 5. How to re-run the acceptance tests

1. **Test 1:** open `/browse/MOBL-58`, expand **Decision Trail** in the right sidebar, and check that "accepted" is not cut off and the title is on the next line.
2. **Test 2:** Jira → Apps → Decision Trail. Expect 2 current decisions now; choose "All decisions" to see 3.
3. **Test 3:** already applied. To repeat it, set D-49CE2A to "Mark accepted" first, then mark it as a duplicate again.
4. **Test 4:** Confluence → Apps → Decision Trail. Compare the counts and rows with Jira.
5. **Test 5:** on the test page, use the byline **Decisions → Capture decisions**, say "Save both", and confirm. Expect "already recorded" for D-C56494 and a message naming **D-6D7CF1**. Check the register counts are unchanged.
6. **Test 6:** create a MOBL work item that mentions MongoDB for payments, wait about 40 s, and expect a Decision Trail comment. Create an unrelated one and expect no comment. Jira → Automation → the flow → Audit log shows both runs.
