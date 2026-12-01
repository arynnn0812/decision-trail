# Decision Trail: Final Submission Checklist

**Deadline:** 22 Dec 2026, 12:00 PM PT = **23 Dec 2026, 1:30 AM IST** (verified)
**Target:** submit on **20 Dec 2026**
**Category:** Apps for Software Teams
**Bonus:** Best Agents (Rovo / assignable agents). This requires the `rovo:agent` module, which the app has.

Requirements below are from the Codegeist 2026 Devpost page as read on 30 Nov 2026. **Re-read the Devpost "Requirements" and "Rules" pages on 15 Dec** in case anything changed. Eligibility was already confirmed by Aryan.

Tick each box only after checking it yourself.

---

## A. The app (what judges install)

- [ ] Final code committed and pushed (`git status` clean, `origin/main` up to date)
- [ ] `forge lint` shows no errors
- [ ] `forge deploy -e production` succeeded; the version number noted here: ______
- [ ] Production migrations ran (register loads with no errors on the production install)
- [ ] App sharing turned on in the Developer Console ("Start sharing your app"); install link copied: ______
- [ ] Install link tested on a **different, fresh** site:
  - [ ] Jira and Confluence both installed by one link
  - [ ] Empty register shows the getting-started steps
  - [ ] Capture from a page works (Rovo on)
  - [ ] A conflicting new work item shows "May conflict" in the sidebar
  - [ ] Register counts match what was captured
- [ ] No "DEV" / "(Development)" labels on the production install
- [ ] Restricted second user sees only decisions from pages and work items they can open (M3)
- [ ] H1 fixed: a user without edit rights cannot change a decision's status

## B. Checkpoints that must still hold on the development site

- [ ] D-49CE2A is superseded, "Replaced by D-6D7CF1"
- [ ] D-C56494 and D-6D7CF1 are accepted
- [ ] MOBL-58 is linked to accepted D-C56494
- [ ] Jira and Confluence registers show the same counts
- [ ] The Automation flow comments only on possible conflicts

## C. Repository and documents

- [ ] README.md:
  - [ ] the problem
  - [ ] what it does, with screenshots
  - [ ] install link
  - [ ] try-it-in-2-minutes steps
  - [ ] prerequisites (Rovo on)
  - [ ] permissions and privacy (what is stored; only visible items are shown)
  - [ ] architecture
  - [ ] optional Automation recipe
  - [ ] troubleshooting (blocked `*.atlassian-dev.net` DNS)
- [ ] LICENSE (MIT, matching `package.json`)
- [ ] `tests/` with `npm test` passing
- [ ] `docs/` updated: these six documents plus the earlier audit set; the remaining-work table shows the final status
- [ ] Automation flow exported to `docs/automation/` (no personal tokens in the export)
- [ ] Decide whether the repo should be public for judges. Only make it public if Devpost asks for it or Aryan wants it; check that it contains no secrets first.

## D. Demo video

- [ ] Recorded following JUDGE_DEMO_SCRIPT.md
- [ ] Under 5:00 (actual length: ____)
- [ ] Shows:
  - [ ] the problem
  - [ ] capture by the Rovo agent
  - [ ] a new conflicting work item flagged
  - [ ] no warning on unrelated work
  - [ ] the explanation and resolution
  - [ ] the lifecycle (superseded) and history
  - [ ] "why did we choose…" answered with the source
- [ ] Nothing simulated; no fake numbers on screen
- [ ] Uploaded to YouTube as **Public**; the link opens in a private browser window: ______
- [ ] Captions checked for product names (Forge, Rovo, Confluence, Jira)

## E. Devpost form

- [ ] Project name and tagline, e.g. "Decision Trail: keep your team's decisions alive and catch work that goes against them"
- [ ] Story sections: Inspiration / What it does / How we built it / Challenges / Accomplishments / What we learned / What's next
- [ ] Category: **Apps for Software Teams**
- [ ] Bonus: **Best Agents.** Explain the `rovo:agent` module and its 5 actions:
  - get-source
  - save-decision
  - search-decisions
  - get-related-decisions
  - link-decision
  - plus the agent's use from Jira Automation
- [ ] Technology requirement explained: built on Forge. List the modules:
  - `rovo:agent` and actions
  - `confluence:contentBylineItem`
  - `jira:issueContext`
  - `jira:globalPage` and `confluence:globalPage`
  - Forge SQL
  - triggers and a scheduled trigger
- [ ] Install link pasted
- [ ] Video link pasted
- [ ] Screenshots or gallery images: register, sidebar warning, agent capture, detail with history
- [ ] Built-with tags: forge, rovo, jira, confluence, javascript, react, sql
- [ ] Every required field complete; previewed; **submitted**; confirmation email received

## F. Final hours (20 Dec)

- [ ] Open the install link and video link one last time, from a private window
- [ ] Development and production sites still load (DNS fine)
- [ ] Screenshot the submitted Devpost page for your records
- [ ] Don't deploy anything to production after submitting unless it fixes a serious bug, and then re-test the install link straight away

---

## How each part supports the judging criteria (20% each)

| Criterion | Where judges see it |
|---|---|
| Technological implementation | Forge SQL + triggers + Rovo actions + permission-aware reads; tests; README architecture |
| Design | Needs attention view, clear warnings with evidence, empty states, consistent wording |
| Potential impact | Problem statement in the app, README and the first 25 seconds of the video |
| Innovation / idea | Decisions become living constraints that new work is checked against, plus their lifecycle |
| Presentation | 4½-minute scripted video, clear Devpost story, working install link |
