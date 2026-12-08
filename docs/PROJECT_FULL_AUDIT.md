# Decision Trail: Full Project Audit

**Audit date:** 1 Dec 2026, 00:20–01:30 IST
**Auditor:** Claude, with Aryan Aggarwal
**Code audited:** commit `3966447` on `main`, clean working tree, in sync with `origin/main` (private GitHub repo `arynnn0812/decision-trail`)
**Live site:** `one-atlas-jjmc.atlassian.net`, development environment
**Hackathon:** Atlassian Codegeist 2026. Deadline **22 Dec 2026, 12:00 PM PT = 23 Dec 2026, 1:30 AM IST**. This was confirmed on the Devpost page on 30 Nov and again in Atlassian's official community announcement on 1 Dec.

Evidence labels used in this document:

| Label | Meaning |
|---|---|
| **LIVE 1 Dec** | Seen working on the live site during this audit |
| **LIVE (earlier date)** | Seen working live earlier, with code unchanged since |
| **MOCK** | Passed in the local mock test harness, not on the live site |
| **CODE** | Read in the source code only |
| **NOT TESTED** | No evidence yet |

---

## 1. Summary

Decision Trail is functionally complete for a hackathon entry. Its core loop works on the live site:

1. Capture decisions from a Confluence page with a Rovo agent.
2. Keep them in a register with statuses and history.
3. Catch Jira work that goes against them, in three places: the work item sidebar, an automatic comment, and the register.

**What is holding the score back is no longer core features. It is:**

1. **The first impression on a fresh install.** A judge who installs the app sees an empty register with only "No decisions match this view." Nothing explains what to do.
2. **The app's main value is hidden.** "Work that goes against a decision" only appears as a small "1 open" tag in a column called *Drift*, or inside a pop-up. There is no "Needs attention" view on the main page.
3. **Release work not yet started:**
   - production deploy and judge install link
   - fresh-site and restricted-user tests
   - README
   - demo data, video and Devpost form
4. **One high-severity permission gap (H1).** Anyone who can see a decision can reject or supersede it.

| Judging criterion (20% each) | Today | After the plan in HACKATHON_REMAINING_WORK.md |
|---|---|---|
| Technological implementation | Strong: Forge SQL, Rovo agent with 5 actions, triggers, permission-aware reads, Automation integration | Strong, plus tests in the repo and the H1 fix |
| Design | Functional, but plain and table-centric; jargon ("Drift"); weak empty states | Dashboard with real counts, Needs attention, clear conflict evidence |
| Potential impact | Clear real problem, but not stated anywhere in the app | Value stated on the register and in the README and video |
| Innovation / idea | Strong: decisions become living constraints checked against new work | Same, made visible |
| Presentation | No video, README or demo data yet | Scripted 4½-minute demo with prepared real data |

---

## 2. What the app does, from a user's point of view

| Where | What the user sees and can do | Status |
|---|---|---|
| **Confluence page byline** "Decisions" | Lists decisions captured from this page, each with a status. Buttons: *Capture decisions* and *Ask Decision Trail* (open Rovo), *Refresh*. | LIVE 1 Dec |
| **Rovo agent** "Decision Trail" | Reads the page or work item. Proposes decisions with their evidence and saves them after the user confirms. Answers "why did we choose X?", "which decisions affect this work item?" and "does this work item go against a decision?". Can link decisions to work items. | LIVE 1 Dec (list and capture proposal); LIVE 25 Nov (save, search, related); link-decision action not re-tested in this audit |
| **Jira work item sidebar** "Decision Trail" | A header tag: *May conflict*, *N related*, or the number of linked decisions. Inside: conflict warnings (*Review with Decision Trail*, *Link as conflict*, *Dismiss*), linked decisions with *Unlink*, a picker to link a decision, and *Check for drift*. | LIVE 1 Dec (view); LIVE 25 Nov (actions) |
| **Decision Register** (Jira Apps menu and Confluence Apps) | Status counts; a filter (current, accepted, proposed, superseded, rejected, all) and keyword search; a table with ref, title, status, decided date, source, work items and drift count. *Open* shows the full decision: work items, possible drift, what it replaces, history, status changes, and superseded-by / duplicate-of. | LIVE 1 Dec (view, filter, detail); search and status buttons not yet tested live |
| **Automatic check of new work** | When a Jira work item is created or its text changes, a Forge trigger compares it with accepted decisions and stores a flag. In MOBL, a Jira Automation flow also asks the agent to review new items, and comments **only** when it finds a possible conflict. | LIVE 25 Nov (MOBL-62 commented, MOBL-63 not); flow confirmed enabled 30 Nov |

---

## 3. Previously established checkpoints

| Checkpoint | Result | Evidence |
|---|---|---|
| MOBL-58 is recorded against **accepted** decision D-C56494 | **Holds** | LIVE 1 Dec: MOBL-58 sidebar reads "1 decision linked: accepted D-C56494 · Use PostgreSQL for the payments service". The register detail lists MOBL-58 as *conflicts*. |
| D-49CE2A is a duplicate of D-6D7CF1 and is **superseded** | **Holds** | LIVE 1 Dec: register "All decisions" shows D-49CE2A *superseded*. Its detail says "Replaced by D-6D7CF1", with history "2026-11-24 11:39 UTC · Marked as duplicate of D-6D7CF1". D-6D7CF1's detail shows "Replaces D-49CE2A". |
| 2 current decisions + 1 superseded, consistent in Jira and Confluence | **Holds** | LIVE 1 Dec: Jira register and Confluence register both show "2 accepted · 0 proposed · 1 superseded · 0 rejected". The Confluence byline lists the same three decisions. |
| Duplicate capture on "Payments service: architecture notes" recognises D-C56494 and D-6D7CF1 | **Holds**, with one wording problem | LIVE 1 Dec: the agent named both refs, said both "appear to be already recorded", left out the open Redis question, and saved nothing. But it then offered to "save them again", which it should not (bug B3). |
| Automation comments only on possible conflict | **Holds** (last run 25 Nov) | LIVE 1 Dec via the Jira REST API: MOBL-62 (Kubernetes) has the "Possible conflict with a recorded decision" comment; MOBL-63 (dark mode) has none. No MOBL items have been created since 25 Nov, so the flow has not run again. MOBL-61 still carries an old comment from before the format fix. |

No reason was found to change any of these.

---

## 4. Frontend audit (UI Kit: `register.jsx`, `panel.jsx`, `byline.jsx`, `shared.jsx`)

**What is good**
- Every screen has a spinner while loading and an error message when something fails.
- Status tags use consistent colours: accepted green, proposed blue, rejected red, superseded grey.
- The sidebar was reworked for narrow widths: wrapping buttons, the title on its own line.
- All text is plain language. No technical IDs are shown except decision refs.
- Inputs have labels (`Label labelFor`), and buttons are disabled while a request is running.

**Issues (ranked)**

| # | Issue | Where | Impact on judges |
|---|---|---|---|
| F1 | **No first-run guidance.** On an empty site, the register says only "No decisions match this view."; the sidebar says "No decisions linked to this work item yet." Neither says how to start. | register, panel | **High.** Judges install on a fresh site. |
| F2 | **The core value is hidden.** Open conflicts appear only as a "1 open" tag, or in the detail pop-up. There is no list of "work that may go against a decision". | register | **High** |
| F3 | **Jargon.** "Drift" (column, button "Check for drift", detail heading "Possible drift") versus "conflict" and "goes against" elsewhere. | all | Medium |
| F4 | **Conflict evidence is thin in the register.** The detail shows "MOBL-61 · mentions mongodb, which this decision chose against" but not the work item's title, or what the decision actually says. | register detail | Medium–High |
| F5 | **"Replaced by D-6D7CF1" and "Replaces D-49CE2A" are plain text.** You can't jump to the related decision. | register detail | Medium |
| F6 | **The detail mixes information and actions.** "Change status" buttons sit inside the content. "Reject" is a loud yellow button. A **superseded** decision still offers "Mark accepted", which silently removes the superseded-by link (bug B4). | register detail | Medium |
| F7 | **Statistics are one line of text** ("2 accepted · 0 proposed …"). Real counts exist for decisions, open conflicts and linked work items, but are not shown prominently. | register | Medium |
| F8 | **Refs wrap mid-word at narrow widths** ("D-" / "49CE2" / "A"), because the table has no column widths. | register | Low |
| F9 | **The Jira register shows two titles:** Jira's module title "Decision Trail" and then the heading "Decision Register". | register (Jira) | Low |
| F10 | **History is empty for older records** ("No history recorded yet." on D-C56494). Decisions and links made before history tracking (migration v004, 24 Nov) have no events. This is a data artefact; new demo data will have full history. | register detail | Low (data) |

Design-system fit: the app uses UI Kit, so it is automatically Atlassian-styled, accessible and consistent in light and dark mode. Custom UI (a full React app) would allow charts and graphs, but would mean a major architecture change. **Recommendation: stay on UI Kit.** Use `Box` with `xcss` for tiles, plus `Tabs`, `EmptyState`, `SectionMessage` and `Lozenge` (details in UI_UX_POLISH_PLAN.md).

---

## 5. Backend and architecture audit

| Area | Finding | Evidence |
|---|---|---|
| Structure | Clear split: `actions/` (Rovo), `resolvers/` (UI), `db/` (SQL), `lib/` (pure logic and Atlassian calls), `drift/` (trigger, check, sidebar status). About 2,900 lines in total. | CODE |
| Build | All 4 entry points bundle without errors. The manifest is valid: 9 functions (all keys ≤ 23 characters), every handler exported, no dangling function references, 5 actions (save-decision has 10 inputs, the maximum). | CODE (esbuild + js-yaml, 1 Dec). `forge lint` **not run today**; it needs Aryan's terminal. |
| Data | Forge SQL with 4 tables (decisions, decision_links, drift_flags, decision_events), versioned migrations v001–v004, bound parameters everywhere. | CODE |
| Validation | Inputs are cleaned and capped (`lib/validate.js`); statuses are checked against a list; issue keys are pattern-checked. | CODE, MOCK |
| Errors | Every action and resolver catches errors and returns a plain message. Errors are logged with context. | CODE |
| Authorisation | Reads are filtered to what the user can see (Confluence pages API, Jira bulkfetch); if a check fails, nothing is shown. Linking requires edit rights on the work item. **Status changes only require view access (H1).** | CODE, MOCK; LIVE for the owner only |
| Performance | The register makes one batched access check per load, but sequential REST pages for big sites (M4). Fine at demo scale. | CODE |
| Secrets | No secrets in the repo; the app uses Forge auth only. `.gitignore` excludes `node_modules` and `.env`. | CODE |
| Logging | Useful logs, plus one leftover debug log of IDs and URLs in `get-source` (L1). | CODE |
| Tests | **No tests in the repo (M7).** The 4 mock suites in a scratch folder all pass on 1 Dec, but their fixtures had drifted out of date and needed updating. That is a reason to put them in the repo. | MOCK |

---

## 6. Atlassian integration audit

| Integration | Status | Notes |
|---|---|---|
| Confluence byline, Confluence register | LIVE 1 Dec | Shows "(Development)" and "DEV" until production deploy |
| Jira sidebar (`jira:issueContext` + header status) | LIVE 1 Dec | Badge "1" on MOBL-58 |
| Jira register (`jira:globalPage`) | LIVE 1 Dec | |
| Rovo agent + 5 actions | LIVE 1 Dec (get-source, search); LIVE 25 Nov (save, related); link-decision not re-tested | Requires Rovo on the site; capture has **no non-Rovo fallback** (risk R3) |
| Forge triggers (created/updated issue) | LIVE 24–25 Nov (flags on MOBL-60/61/62) | Updated-issue path (T22) not yet tested live |
| Jira Automation flow | LIVE 25 Nov; enabled 30 Nov | Runs on Aryan's Rovo connection, costs Rovo credits per new MOBL item (M6). It is a site configuration, **not part of the app**, so judges won't get it from the install link; it should be documented as an optional recipe. |
| Scopes | `read:page:confluence`, `read:comment:confluence`, `read:jira-work` | Minimal. The blog-post check lacks a scope (L3). |
| Network | Forge screens are served from `*.cdn.prod.atlassian-dev.net`. On 30 Nov–1 Dec, Aryan's JioFiber DNS refused that domain, so every screen hung on loading. **Fixed** by switching the Mac to Cloudflare DNS (1.1.1.1). | LIVE 1 Dec. Worth a troubleshooting line in the README. |

---

## 7. Core Decision Trail functionality

| Capability | Status | Evidence |
|---|---|---|
| Capture from a Confluence page via the agent | Works | LIVE 25 Nov; re-checked 1 Dec (proposal step) |
| Capture from a Jira work item | Implemented | CODE; not re-tested in this audit |
| Exact-duplicate detection (fingerprint) | Works | LIVE 25 Nov, MOCK |
| Reworded-duplicate detection (similarity) | Works in mock; live T12 **not tested** | MOCK |
| Duplicate of a superseded decision points to its replacement | Works | LIVE 25 Nov, MOCK |
| Statuses: proposed / accepted / rejected / superseded | Works | LIVE 1 Dec (view); status buttons T17 **not tested live** |
| Supersede / mark duplicate, with "Replaces" and "Replaced by" | Works | LIVE 1 Dec |
| History (captured, linked, unlinked, status, superseded, duplicate, drift dismissed) | Works for records after 24 Nov | LIVE 1 Dec |
| Conflict detection (rejected option mentioned) and "related" detection | Works | LIVE 1 Dec (MOBL-61 → D-C56494 *mongodb*; MOBL-62 → D-6D7CF1 *kubernetes*), MOCK |
| Conflict explanation and evidence | Partly | Sidebar and agent quote the matching words; the register detail lacks the work item's title (F4) |
| Link decision ↔ work item (affects / implements / conflicts) | Works | LIVE 1 Dec (MOBL-58, MOBL-60) |
| Confluence ↔ Jira consistency | Works | One shared SQL database through multi-app install; LIVE 1 Dec |

---

## 8. Security findings (status on 1 Dec)

| ID | Severity | Finding | Status |
|---|---|---|---|
| H1 | High | Anyone who can see a decision can change its status or supersede it | **Fix built 8 Dec**, waiting for deploy: needs edit rights on the source page or work item |
| H2 | High | Code uncommitted, no backup | **Resolved.** Pushed to GitHub (public since 5 Dec). |
| M1 | Medium | Prompt injection via page or work item text | Open. Mitigated: the agent quotes evidence, and saving needs user confirmation. Document it. |
| M2 | Medium | `canEditIssue` falls back to the view check if the permission API fails | **Fix built 8 Dec** (fails closed), waiting for deploy |
| M3 | Medium | No live test with a restricted user | Open (needs a second account) |
| M4 | Medium | Many sequential access-check calls on very large registers | Open (fine at demo scale) |
| M5 | Medium | Trigger reads every created or updated work item | Open (scope to projects with decisions) |
| M6 | Medium | Automation flow uses one person's Rovo credits | Open (document) |
| M7 | Medium | No tests in the repo | **Done 4 Dec** (40 tests on 8 Dec) |
| L1–L6 | Low | Debug log; URL scheme check; blog-post scope; ref-collision retry; drift counts include non-accepted decisions; duplicate events | Open |

---

## 9. Judge-perspective evaluation

| Question a judge asks in the first minute | Does the app answer it today? | Fix |
|---|---|---|
| What problem does it solve? | **No.** Only "Every decision captured … in one place." | One-line value statement on the register; README; video opening |
| Why is it important? | No | Video intro: decisions get buried in pages and chats; new work quietly contradicts them; teams rediscover old debates |
| How does it solve it? | Partly, but only if you already have data | Needs attention view, empty-state steps, demo data |
| How is it different from Jira comments or Confluence docs? | Not stated | It **checks new work against past decisions automatically**, and keeps a lifecycle (superseded, duplicate) and history. Docs and comments do neither. |
| Practical benefit for a software team? | Implicit | Fewer reversals and re-debates; onboarding ("why did we pick Postgres?" answered with the source); review new tickets before work starts |

---

## 10. Candidate improvements, ranked

Scores run from 1 (low) to 5 (high).

| # | Improvement | Judge impact | Effort | Risk | Essential? | Verdict |
|---|---|---|---|---|---|---|
| 9 | First-time experience (empty states with 3 steps, value statement) | 5 | 1 (≈1.5 h) | 1 | **Essential** | Do first |
| 3 + 6 | Conflict explanation + resolution in a **Needs attention** list on the register (work item title, decision text, why; actions Review / Link as conflict / Dismiss) | 5 | 3 (≈4 h) | 2 | **Essential** | Do |
| 7 | Summary tiles from real counts (current decisions, open conflicts, linked work items, superseded) | 4 | 2 (≈1.5 h) | 1 | High | Do |
| 10 | Guided demo scenario (prepared real data + script) | 5 | 2 (≈3 h) | 2 | **Essential** | Do |
| 5 | History / audit trail | 3 | done | – | – | Exists; fresh demo data shows it fully |
| 1 | Timeline → **Recent activity** list (last 15 events, real) | 3 | 2 (≈2 h, new query) | 2 | Medium | Do if week 1 goes well |
| 8 | One-click navigation (clickable replaced-by / replaces inside the detail) | 3 | 1 (≈1 h) | 1 | Medium | Do |
| 4 | Search and filtering | 2 | done | – | – | Exists; verify live (T15) |
| 2 | Relationship graph visualisation | 2 | 5 (Custom UI) | 4 | Optional | **Skip.** A text lineage chain gives most of the value. |
| – | Manual "Record a decision" form (fallback when Rovo is off) | 3 | 3 (≈3.5 h) | 2 | Medium | Consider after the essentials; lowers the risk that a judge's site lacks Rovo |

---

## 11. Top risks

| ID | Risk | Likelihood | Mitigation |
|---|---|---|---|
| R1 | First production deploy or SQL migration fails late | Medium | Deploy to production **this week** (P0-3), not in the last days |
| R2 | A judge installs and sees an empty, unexplained app | High (today) | Empty-state guidance + README "try it in 2 minutes" |
| R3 | A judge's site has Rovo off, so capture is impossible | Low–Medium | README prerequisite; optional manual form |
| R4 | Rovo answers vary between takes during video recording | Medium | Record several takes, trim waiting time, keep prompts fixed |
| R5 | Local DNS blocks Forge screens again (another network) | Low | Keep the Cloudflare DNS setting; README troubleshooting |
| R6 | A permission gap noticed by a technical judge (H1) | Medium | Fix H1 in week 1 |
