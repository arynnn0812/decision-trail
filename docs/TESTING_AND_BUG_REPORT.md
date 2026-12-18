# Decision Trail: Testing and Bug Report

**Test run:** 1 Dec 2026, 00:30–01:20 IST
**Code under test:** commit `3966447` on 1 Dec; development versions 2.9.0 and 2.10.0 on 4 Dec (section 3b)
**Site:** `one-atlas-jjmc.atlassian.net`, tested as the app owner (Aryan's account) in the Claude desktop built-in browser at 800 px and 1440 px wide.

**Results:**
- **PASS** = executed today and behaved as expected.
- **FAIL** = executed and wrong.
- **NOT RUN** = no test today.

Earlier live results are listed separately with their dates. Nothing below is reported as passed unless it was actually run.

---

## 1. Build and static checks (1 Dec)

| ID | Check | Result |
|---|---|---|
| S1 | `esbuild` bundles `src/index.js`, `register.jsx`, `panel.jsx`, `byline.jsx` | PASS (no errors or warnings) |
| S2 | Manifest parses; 9 functions; all keys ≤ 23 characters; every handler exported from `src/index.js`; no dangling function references | PASS |
| S3 | Rovo actions within limits (save-decision has 10 inputs, the maximum) | PASS |
| S4 | Repo state: clean, in sync with `origin/main`; working copy identical to the Mac (SHA-1 of all 35 tracked files) | PASS |
| S5 | `forge lint` | NOT RUN on 1 Dec. **PASS 4 Dec** ("No issues found", run by Aryan before deploying v2.9.0) |

## 2. Mock test suites (1 Dec, local harness with fake Forge SQL and APIs)

| Suite | What it covers | Result |
|---|---|---|
| test.mjs | Reworded duplicate is rejected with the existing ref; a different decision saves; register search; detail (links, events, candidates); "can't replace itself"; invalid status | PASS, after fixture update |
| test2.mjs | Status-only edits are ignored; a new work item is flagged (*kubernetes* vs D-6D7CF1) and read as the app; sidebar and agent see the flag; dismiss keeps it dismissed after an edit; `checkDrift` resolver | PASS, after fixture update |
| test3.mjs | Sidebar header: "May conflict" / "1 related" / badge "1" / nothing / bad key | PASS, after fixture update |
| test4.mjs | Permissions: hidden pages and work items are filtered from the register, detail, search, related, link, status change and supersede; fails closed when the access check errors | PASS |

**Why fixtures needed updating:** tests 1–3 were written before the permission filter. Their sample decisions had no source page, so the filter (correctly) hid them. My scratch fake-Jira module had also been changed for test 4, which made it always return the same work item. After giving the samples a visible source and restoring the fake work item text, all four suites pass. **This is a harness problem, not a product regression.** It is also the reason to move the tests into the repo (task H8).

## 3. Live tests (1 Dec)

| ID | Test | Expected | Result |
|---|---|---|---|
| L1 | Open the Jira register (after the DNS fix) | Loads; "2 accepted · 0 proposed · 1 superseded · 0 rejected" | **PASS** |
| L2 | Open the Confluence register | Same counts and rows as Jira | **PASS** |
| L3 | Filter "All decisions" | 3 rows: D-49CE2A superseded, D-6D7CF1 and D-C56494 accepted | **PASS** |
| L4 | Open D-49CE2A | "Replaced by D-6D7CF1"; history "2026-11-24 11:39 UTC · Marked as duplicate of D-6D7CF1" | **PASS** |
| L5 | Open D-C56494 | Work item MOBL-58 *conflicts*; possible conflict MOBL-61 *mentions mongodb* | **PASS** (history empty, see B6) |
| L6 | Open D-6D7CF1 | MOBL-60 *conflicts*; possible conflict MOBL-62 *mentions kubernetes*; Replaces D-49CE2A; history shows the link and a dismissal | **PASS** |
| L7 | MOBL-58 sidebar | Header badge "1"; "1 decision linked: accepted D-C56494" | **PASS** |
| L8 | Confluence byline on "Payments service: architecture notes" | 3 decisions with statuses; D-49CE2A "replaced by D-6D7CF1" | **PASS** |
| L9 | Agent: "Which recorded decisions relate to this page?" | Lists D-C56494 and D-6D7CF1, ref and title in bold, source link at the end | **PASS** |
| L10 | Agent: "Capture the decisions from this page." on an already-captured page | Recognises both as recorded, saves nothing, skips the open question | **PASS**, with wording bug B3 |
| L11 | Automation evidence (Jira REST, read-only) | MOBL-62 has the conflict comment; MOBL-63 has none; no new MOBL items since 25 Nov | **PASS** (evidence of the 25 Nov run; the flow did not run again today) |
| L12 | Browser console on the register | No errors from the app | **Inconclusive.** Errors seen were Jira's own (404s, analytics blocked by the browser) plus one "Handshake timeout" from before the DNS fix. Re-check in a fresh session. |

## 3b. Live tests on 4 Dec (development versions 2.9.0 and 2.10.0)

| ID | Test | Result |
|---|---|---|
| L13 | Register header shows the new value statement; counts still "2 accepted · 0 proposed · 1 superseded · 0 rejected" | **PASS** |
| L14 | "Flagged work" column with "1 to review" on D-6D7CF1 and D-C56494; refs on one line at 1280 px | **PASS** |
| L15 | Search with no match shows "No decisions match this view." plus **Show all current decisions**; the button clears the search | **PASS** |
| T15 | Register search "fargate" (current view) returns only D-6D7CF1 | **PASS** |
| L16 | D-6D7CF1 detail: "Flagged work items", "MOBL-62 · may go against it: mentions kubernetes…", history "Warning dismissed on MOBL-59" | **PASS** |
| L17 | Confluence byline: "2 current decisions and 1 superseded, captured from this page:" | **PASS** |
| L18 | Byline **Capture decisions** opens Rovo with "Capture the decisions from this page." (settles the 1 Dec observation) | **PASS** |
| L19 | MOBL-63 sidebar: new empty-state text; **Check against decisions** says "Nothing in this work item goes against an accepted decision." | **PASS** |
| L20 | MOBL-58 sidebar still shows accepted D-C56494 (conflicts) | **PASS** |
| L21 | Capture in a **new** Rovo chat on an already-captured page | **FAIL for B3.** The agent listed both decisions and asked "Should I save these decisions?" without noticing they're recorded (the 1 Dec prompt rule only helps when the agent already knows the refs). Fix built 4 Dec: get-source now returns `alreadyRecorded`, and the prompt tells the agent to mark matches and not offer to save them. Waiting for deploy + re-test. |
| L22 | Same test after the fix (version 2.10.0), in a new Rovo chat | **PASS.** "…all the decisions mentioned have already been recorded", listing D-C56494 (Accepted), D-6D7CF1 (Accepted) and D-49CE2A (Superseded by D-6D7CF1); "There are no new decisions to save"; the Redis open question is not treated as a decision. |
| – | Empty register on a site with no decisions (getting-started view) | NOT RUN here (this site has decisions); covered by the fresh-site test C3 |

## 3c. Audit on 8 Dec

| ID | Check | Result |
|---|---|---|
| S6 | `npm test` on the Mac | **PASS**: 40 tests (6 new for H1/B4, 2 for the register dashboard) |
| S7 | Injected bugs: removing the edit-rights check makes 3 tests fail; removing the conflict rule or the visibility check made 4 fail (4 Dec) | **PASS** (the tests catch real regressions) |
| L23 | Live register (v3.0.0) still loads with "2 accepted · 0 proposed · 1 superseded · 0 rejected" | **PASS** |
| L24 | Weekly personal-data report: log line in development 1–8 Dec | **Not yet run** (expected by about 12 Dec); re-check |
| L25 | Register after deploy (8 Dec, 13:10 UTC): tiles show 2 current decisions, 2 work items to review, 2 linked work items, 1 superseded | **PASS** |
| L26 | "Needs attention (2)" opens first: MOBL-62 → D-6D7CF1 and MOBL-61 → D-C56494, each with work item title, decision, "What was decided" and reason | **PASS** |
| L27 | "All decisions" tab: table with fixed column widths (refs on one line at 1280 px) | **PASS** |
| L28 | D-6D7CF1 "Replaces" → click D-49CE2A opens it; it shows "Replaced by D-6D7CF1" (clickable) and only **Restore as accepted…**; the confirmation text appears; **Cancel** leaves it superseded with history unchanged | **PASS** (not confirmed, so no data changed) |
| L29 | MOBL-62 sidebar warning includes "The decision: Deploy the service on AWS ECS Fargate rather than Kubernetes." | **PASS** |
| – | H1 refusal for a user who can view but not edit | NOT RUN live (needs a second, restricted account: M3); covered by 6 tests |

## 3d. End-to-end on production, one-atlas-jjmc (8 Dec)

Production was installed next to development with the Forge CLI (Jira, then Confluence). It has its own empty database, so the development checkpoints are untouched.

| ID | Check | Result |
|---|---|---|
| L30 | Production register on first open: empty state plus "Get started in two minutes", no "Development" label | **PASS** |
| L31 | The installation link can't add Confluence here: "App already installed on this site" (the development install counts); `forge install -e production --site … --product confluence` works | **PASS** (finding: use the CLI when development is already on the site) |
| L32 | Page "Notifications service: design review" (Mobile Development space) shows "Decisions" next to "Decisions (Development)"; the production agent opens as "Decision Trail" | **PASS** |
| L33 | Agent finds the 2 decisions (SQS instead of Kafka; FCM instead of a self-hosted gateway) with owner, date, rationale, alternatives and exact quotes, leaves out the open question, and saves only after **Confirm selected**: D-0A415A, D-A68AED | **PASS** |
| L34 | Both show as accepted in the register, with tiles "2 current decisions" | **PASS** |
| L35 | New PLAT-33510 "Set up a Kafka cluster for notification jobs": production sidebar shows "May conflict", then "May go against D-0A415A … This work item mentions kafka, which this decision chose against." The development panel shows nothing | **PASS** |
| L36 | New PLAT-33511 "Fix the typo on the login screen": no warning. Register opens on "Needs attention (1)" with PLAT-33510 | **PASS** |
| L37 | Development 3.3.0 (10 Dec): page popup shows only the heading and a spinner while loading, then the text and all three buttons together | **PASS** (B12 fixed) |
| L38 | MOBL-62 development panel: spinner only while loading, then the warning and buttons together; **Refresh** keeps the warning on screen and shows "Refreshing…" with Check and Refresh greyed out | **PASS** |
| L39 | Register "All decisions" at 990 px and 860 px wide: D-6D7CF1 and D-C56494 stay on one line | **PASS** (B7 fixed) |
| L40 | Register while loading: shows "Needs attention (0)", the **All decisions** tab and the Search buttons, then the tiles push everything down about 120 px and the tab switches to Needs attention | **FAIL** → B13 |
| L41 | Development, after the B13 fix (10 Dec): register shows only the heading and a spinner, then the tiles, the **Needs attention (2)** tab and both warnings at once | **PASS** (B13 fixed) |
| L42 | Production 3.2.0 (10 Dec): design review popup shows a spinner, then "2 current decisions" (D-A68AED, D-0A415A) with the buttons; PLAT-33510's production panel shows a spinner, then the D-0A415A warning and buttons together | **PASS** |

## 4. Earlier live results (code unchanged since)

| Date | Result |
|---|---|
| 24–25 Nov | Batch B tests 1–4 |
| 25 Nov | Test 5 duplicate capture ("Both decisions were already recorded: D-C56494 … D-6D7CF1") |
| 24–25 Nov | Automatic conflict flag on create; agent review verdict; Drift column; header status; *Check for drift*; link and dismiss, with no reopen after dismiss |
| 25 Nov | Automation: MOBL-62 commented, MOBL-63 not; audit log success |
| 25 Nov | "Why did we choose…" via search without page context |
| 25 Nov | Permission build, owner positive path only |

## 5. Not tested yet

| ID | Test | Needed for | Planned |
|---|---|---|---|
| T12 | Reworded duplicate via the agent, live | Duplicate detection | H7 |
| T15 | Register search, live | Search | H7 |
| T17 | Status buttons and supersede in the detail, live | Lifecycle | H7, on a throw-away decision |
| T22 | Conflict check when a work item's text is edited | Conflict detection | H7 |
| M3 | Restricted second user sees only what they may see | Security | H7 |
| C1–C3 | Production deploy, install link, fresh empty site | Submission | Week 1–2 |
| – | Site with Rovo turned off (buttons show "Rovo is not turned on…") | Robustness | C3 |
| – | Larger data (hundreds of decisions) | Performance | Optional |

---

## 6. Bugs and issues found

| ID | Severity | Description | Where | Status / fix |
|---|---|---|---|---|
| B1 | High (environment) | JioFiber DNS refused `*.cdn.prod.atlassian-dev.net`, so every Forge screen hung on "loading" in both browsers. Diagnosed with `nslookup`: the router's DNS answered REFUSED; Cloudflare (1.1.1.1) answered correctly. | Aryan's network | **Fixed 1 Dec:** Mac Wi-Fi DNS set to 1.1.1.1 / 1.0.0.1 (+ IPv6). Undo with `sudo networksetup -setdnsservers Wi-Fi empty`. Add to README troubleshooting. |
| B2 | Medium (process) | Mock test fixtures drifted out of date; tests live outside the repo | `/tmp/bt` | Fixtures updated 1 Dec; move into the repo (H8) |
| B3 | Low | On an already-captured page, the agent offers to save the decisions again | Agent prompt, get-source | **Fixed 4 Dec** (v2.10.0): get-source returns `alreadyRecorded`, and the prompt uses it. Verified live in a new chat (L22). |
| B4 | Medium (**fix built 8 Dec**) | A superseded decision's detail still offers *Mark accepted / Mark proposed / Reject*. `setStatus` clears `superseded_by`, so one click silently undoes the supersede. | `register.jsx`, `db/decisions.js` | Confirmation + status-aware actions (M1) |
| B5 | Low (**fix built 8 Dec**) | "Replaced by" and "Replaces" refs are not clickable | register detail | M1 |
| B6 | Low (data) | No history for records created before migration v004 (24 Nov), e.g. D-C56494 | data | Fresh demo data (C5) |
| B7 | Low (**fixed 10 Dec**, L39) | Refs wrap mid-word in narrow windows ("D-" / "49CE2" / "A") | register table | Column widths fixed 8 Dec for 1280 px; still wrapped at about 990 px (L34). The Ref cell now has a minimum width, so refs stay on one line |
| B8 | Low | Mixed terms: "Drift" vs "conflict" vs "goes against" | all screens | H5 |
| B9 | High (judging) | Empty register and sidebar give no guidance on a fresh install | register, sidebar, byline | C4 |
| B11 | Low | Pressing Enter in the register's Search box doesn't search; you must click **Search** | register | Deferred: UI Kit's Textfield has no key handler, so the search box has to become a Form |
| B12 | Low (**fixed 10 Dec**, L37–L38) | The byline popup draws its buttons first, then the empty-state text pushes them down; a quick click can hit **Ask Decision Trail** instead of **Capture decisions** (happened once in L33; the agent still found and saved both decisions) | `byline.jsx`, `panel.jsx` | Both now show only a spinner until the first load finishes. The Jira panel had the same fault, with **Link as conflict** and **Dismiss** able to move under a click |
| B13 | Low (**fixed 10 Dec**, L41) | Register while loading shows "Needs attention (0)", the wrong tab and the buttons; then the tiles and warnings push everything down, so a click can land on **Link as conflict** or **Dismiss** (L40) | `register.jsx` | Shows only the heading and a spinner until the first load finishes |
| B10 | Low | Leftover open conflict flags (MOBL-61 → D-C56494, MOBL-62 → D-6D7CF1) and MOBL-61's old empty-verdict comment | site data | Review before the demo; deleting the comment needs Aryan's OK |
| – | High (security) | H1: status changes need only view access | resolvers | **Fix built 8 Dec** (edit rights on the source); waiting for deploy |

**Observation from 1 Dec, resolved 4 Dec:** *Capture decisions* in the byline seemed not to open Rovo in an 800 px window. On 4 Dec at 1280 px it opened Rovo with the correct capture prompt (L18).
