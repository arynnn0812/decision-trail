# Decision Trail: Remaining Work Before Submission

**Updated:** 10 Dec 2026
**Deadline (verified):** 22 Dec 2026, 12:00 PM PT = **23 Dec 2026, 1:30 AM IST**. This was confirmed on the Devpost page on 30 Nov and in Atlassian's official community announcement.
**Our target submission:** **20 Dec 2026**, which leaves two days of buffer.
**Time left on 1 Dec:** 22 days to the deadline; 19 days to the target.

Priorities:

| Priority | Meaning |
|---|---|
| **Critical** | Must be done before submission |
| **High** | Significantly improves judging |
| **Medium** | Useful polish |
| **Optional** | Only if time remains |

Effort is in focused hours for Aryan with Claude's help. Risk is the chance of a surprise that costs extra time.

---

## 1. Task table

| ID | Task | Current status | Priority | Est. effort | Risk |
|---|---|---|---|---|---|
| C1 | Production deploy (`forge deploy -e production`) and check that migrations ran | **Done:** production at 3.2.0 on 10 Dec, the same code as development 3.3.0 (loading and ref-width fixes). Migrations confirmed by fresh installs | Critical | 1 h | Medium: first production deploy |
| C2 | Turn on app sharing, get the judge install link, test it on a second (free) developer site | **Done 8 Dec:** install link used on the new site decisiontrail-demo.atlassian.net (production, Jira + Confluence, v3.1.0, "Up to date"). Note: the Confluence box starts **unticked** in Atlassian's install dialog, so README and Devpost must say to tick it | Critical | 1.5 h | Medium |
| C3 | Fresh-site test: install on an empty site → capture → register → conflict on a new work item | **Done 8 Dec** on production at one-atlas-jjmc (which has Rovo): capture → register → conflict on a new work item all pass (L30–L36). On the free decisiontrail-demo site, install and empty states pass but capture is blocked because the site has no Rovo | Critical | 1.5 h | Medium |
| C4 | First-run empty states and a one-line value statement (register, sidebar, byline) | **Done 4 Dec** (v2.9.0): register, sidebar and byline checked live; the empty-register view itself is checked on the fresh site (C3) | Critical | 1.5 h | Low |
| C5 | Demo data: a new Confluence page captured live; prepared conflicting and non-conflicting work items; tidy the leftovers (open flags on MOBL-61 and MOBL-62; the old MOBL-61 comment, which needs your OK to delete) | **Started 8 Dec** on one-atlas-jjmc production (D-0A415A, D-A68AED, PLAT-33510/33511). **Moves to the recording site** (phase 2): page, a superseded pair for the lifecycle scene, Automation rule. The MOBL leftovers (B10) stay as they are: they're on the development install and won't be filmed | Critical | 3 h | Low–Medium |
| C6 | Demo video under 5 minutes, public on YouTube | Not started | Critical | 6 h | Medium: Rovo timing between takes |
| C7 | Devpost form: story, category (Apps for Software Teams), Best Agents bonus (`rovo:agent`), technology explanation, install link, video | Not started | Critical | 2 h | Low |
| C8 | README (problem, features, install, try-it-in-2-minutes, architecture, permissions, troubleshooting) + LICENSE (MIT, as `package.json` says) | LICENSE and PRIVACY done 5 Dec; README written 8 Dec. **Still to add:** screenshots, video link, a note that Forge demo sites include Rovo (free developer sites may not), and `--product confluence` in the development install steps | Critical | 1.5 h | Low |
| C9 | Personal-data reporting for stored account IDs (needed for the "stores personal data: Yes" declaration) | **Built 5 Dec**, 5 tests. **Not yet seen running:** check the logs (phase 1). Several deploys since then; allow until about 17 Dec, a week after the last deploy | Critical | 2 h | Low |
| C10 | Give the app a proper display name ("Decision Trail" instead of "decision-trail") in Developer Console → Settings, so the install page looks finished | **Done 8 Dec:** app renamed "Decision Trail", with a description | High | 0.25 h | Low |
| H1 | Security fix H1: changing a decision's status or superseding it requires edit rights on its source page or work item | **Done 8 Dec (deployed, checked live):** status changes and superseding need edit rights on the source page (page operations API, existing scope) or work item; 6 tests | High | 2 h | Medium: Confluence permission check |
| H2 | **Needs attention** list on the register: open conflicts with the work item title, decision text and why; actions Review / Link as conflict / Dismiss | **Done 8 Dec (deployed, checked live):** "Needs attention" tab with Review / Link / Dismiss / Open decision | High | 4 h | Medium |
| H3 | Conflict evidence: show the work item title and the decision text in the sidebar warning and the register detail | **Done 8 Dec (deployed, checked live):** work item title and decision text in the register and sidebar | High | 1.5 h | Low |
| H4 | Summary tiles from real counts: current decisions, open conflicts, linked work items, superseded | **Done 8 Dec (deployed, checked live):** 4 tiles from real counts | High | 1.5 h | Low |
| H5 | Plain wording: "Drift" → "Possible conflicts" in all screens (internal names unchanged) | **Done 4 Dec** (v2.9.0): "Flagged work" / "to review" / "Check against decisions"; the count includes related items, so not "Possible conflicts" | High | 0.5 h | Low |
| H6 | Agent prompt: never offer to "save again" a decision that is already recorded (bug B3) | **Done 4 Dec** (v2.10.0): get-source returns `alreadyRecorded`; verified live in a new Rovo chat | High | 0.25 h | Low |
| H7 | Live checks still open: T12 reworded duplicate, T15 register search, T17 status buttons, T22 conflict check on edit; restricted second user (M3) | Not started | High | 2.5 h | Medium: needs a second account |
| H8 | Put the mock tests in the repo (`tests/`, `npm test` with `node:test`) | **Done 4 Dec:** 25 tests in `tests/`, `npm test` passes on the Mac; checked that injected bugs make them fail | High | 2 h | Low |
| M1 | Detail pop-up polish: clickable "Replaced by" and "Replaces"; actions grouped at the bottom; confirm before un-superseding (bug B4) | **Done 8 Dec (deployed, checked live):** clickable "Replaced by"/"Replaces"; superseded decisions only offer "Restore as accepted…" with a confirmation (also enforced by the backend) | Medium | 2 h | Low |
| M2 | **Recent activity** list (last 15 real events) on the register | Not started. **Recommendation 10 Dec: skip** unless phase 1 finishes early; each decision already shows its history | Medium | 2 h | Low–Medium |
| M3 | Table column widths (refs don't wrap); drop the duplicate heading in Jira; Enter in the Search box runs the search (B11) | **Done 10 Dec:** refs stay on one line at 860 px (L39). B11 (Enter-to-search) stays deferred | Medium | 0.5 h | Low |
| M4 | Export the Automation flow to `docs/automation/` and document it as an optional recipe (it is not part of the install) | **Dropped to optional 10 Dec:** the README already gives the rule step by step, and an export would need checking for personal data | Optional | 0.5 h | Low |
| M5 | Quick fixes: remove the debug log (L1); fail closed in `canEditIssue` (M2); conflict counts only for accepted decisions (L5) | **Done:** all three deployed to production (3.1.0 and later) | Medium | 1 h | Low |
| M6 | Manual "Record a decision" form in the register (fallback when Rovo is off) | Not started. Useful for free sites without Rovo, but **judges' sites have Rovo** (Atlassian staff answer on the developer forum, Nov 2026), so it stays optional | Medium | 3.5 h | Medium |
| O1 | Link straight to one decision (URL opens its detail) | Not started | Optional | 2 h | Medium |
| O2 | Scale work: parallel access checks (M4), limit the trigger to projects with decisions (M5), ref retry (L4), event de-duplication (L6) | Not started | Optional | 3 h | Low |
| O3 | Relationship graph visualisation | Not started | Optional, **not recommended** | 8 h+ | High: needs Custom UI |

### Workload

| Priority | Hours |
|---|---|
| Critical | 18 |
| High | 14.25 |
| Medium | 9.5 |
| **Critical + High** | **≈ 32 h** |
| **Critical + High + Medium** | **≈ 42 h** |

At about 2.5 focused hours a day, Critical + High + Medium fits by 20 Dec with a small buffer. If there's less time, drop M6 first, then M2.

---

## Status on 10 Dec (audit)

- **Time left:** 12½ days to the deadline (23 Dec, 1:30 AM IST); 10 days to the 20 Dec target.
- **App:** feature-complete. Production 3.2.0 = development 3.3.0. 40 tests pass. GitHub up to date at `83f1db5` (plus today's test-report line).
- **Verified live on production (one-atlas-jjmc):** capture with quotes, register tiles, conflict warning on new work, no warning on unrelated work, no "Development" labels, steady loading (L30–L42).
- **Not yet verified live:** T12 reworded duplicate, T15 register search, T17 status buttons, T22 check on edit (H7); a restricted second user (M3); the weekly personal-data report (C9).
- **Biggest remaining work:** the video (C6), the recording site and its data (C5), README screenshots (C8) and the Devpost text (C7). None of them is code.
- **Recording site:** one-atlas-jjmc has both installs, so "Decisions (Development)" sits next to "Decisions" and every work item has two panels. A Forge demo site with only production installed avoids that, has Rovo, and matches what judges use.

## Status on 8 Dec (audit)

- **Time left:** 14 days to the deadline (23 Dec, 1:30 AM IST); 12 days to the 20 Dec target.
- **On GitHub (commit `8113e15`, public):** wording, empty states, already-recorded check, tests, personal-data report, privacy policy, licence.
- **Deployed:** development and production at major version 3 (5 Dec). Sharing is on, and the install link is in FINAL_SUBMISSION_CHECKLIST.md.
- **Deployed to development and pushed on 8 Dec (commit `1a7202c`), checked live (L25–L29):** register dashboard (H2, H3, H4), H1 edit-rights fix, M1/B4/B5 detail fixes, M2, L5, column widths. Production still runs the 5 Dec version, so redeploy it before sharing the link widely.
- **Waiting on Aryan:**
  1. ~~deploy and commit this batch~~ (done 8 Dec);
  2. ~~create the second (fresh) site~~: **done 8 Dec**, decisiontrail-demo.atlassian.net (Jira project PAY "Payments Platform", Rovo available, Decision Trail installed from the link).
- **To check later:** the weekly personal-data report has not run yet (no log line from 1–8 Dec). As a weekly job deployed on 5 Dec, it should run by about 12 Dec.
- **Behind plan by about 2 days:** H1 was planned for 6–7 Dec. The week-2 items (README, fresh-site test, demo data) now start 9–10 Dec.

### Finding on 8 Dec: Rovo on free developer sites

- **What happened:** the new free Cloud Developer Bundle site (decisiontrail-demo) has **no Rovo chat**, although Admin → AI and Rovo → Access says "Rovo features are available for all apps". Decision Trail's capture button correctly says "Rovo is not turned on for this site". Other Codegeist 2026 entrants report the same on the developer forum.
- **Workaround suggested there:** a **Forge demo site**, which includes enterprise Jira, Confluence and Rovo and lasts 90 days per developer. Run `forge site provision`, then `forge install --demo-site`.
- **Judges:** an Atlassian staff answer on the developer forum (thread "Codegeist 2026: will judges' test sites have Rovo enabled…") says judges use the same demo sites, which include Rovo, and that the installation link works on any site.
- **Consequences:**
  - (1) Record the demo on a Rovo-enabled site: the demo site, or the current site (which shows "DEV" labels).
  - (2) Optional: a manual "Record a decision" form (M6), for people on free sites without Rovo.
  - (3) State the Rovo requirement clearly in the README and on Devpost (done in the README).

---

## 2. Phase plan (from 10 Dec)

The earlier week-by-week plan (1–20 Dec) is done up to the code work. What's left, in order:

| Phase | Dates | Work | Who |
|---|---|---|---|
| **1. Lock the app** | 10–13 Dec | Commit the test report. Check the personal-data report logs. Run the open live checks (H7) on production. Draft the Devpost text and update the README text | Aryan: commit, logs. Claude: checks, drafts |
| **Code freeze** | 14 Dec | Only bug fixes after this. Production already has the final code unless phase 1 finds a bug | — |
| **2. Recording site** | 14–15 Dec | Provision a Forge demo site, install production (Jira + Confluence), add the demo data, a superseded pair and the Automation rule. Update the demo script. Re-read the Devpost rules. Rehearse twice | Aryan: CLI, Automation rule, rehearsal. Claude: data, script |
| **3. Video** | 16–18 Dec | Record scene by scene, edit to under 5:00, upload as Public on YouTube, check in a private window. Take the README and Devpost screenshots during the takes | Aryan |
| **4. Write-up** | 18–19 Dec | README screenshots and video link. Devpost form filled from the draft, previewed | Aryan, with Claude |
| **5. Submit** | 20 Dec | Submit, check the confirmation email, open both links from a private window. 21–22 Dec is buffer only | Aryan |

## 3. Rules while doing this work

- **Keep these records unchanged:**
  - D-49CE2A stays superseded as a duplicate of D-6D7CF1.
  - D-C56494 and D-6D7CF1 stay accepted.
  - MOBL-58 stays linked to D-C56494.
- **The Automation flow keeps commenting only on possible conflicts.**
- **Small steps:** one change → bundle check → deploy to development → check live → commit.
- **Ask Aryan first** before anything permanent (deleting comments or data), before accepting terms, and before changing Atlassian settings.
- **No invented numbers or activity.** Every statistic on screen comes from the database.
