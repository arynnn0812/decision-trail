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
- [x] `forge lint` shows no errors (5 Dec)
- [x] `forge deploy -e production` succeeded; production **3.2.0** deployed 10 Dec (final code unless a bug turns up). Redeploy only for a bug fix after the 14 Dec freeze.
- [x] Production migrations ran (fresh-site register loads with no errors, 8 Dec)
- [x] App sharing turned on in the Developer Console (5 Dec): Sharing with anyone; company "Independent developer"; support aryanaggarwal.k90@gmail.com; privacy policy `docs/PRIVACY.md` on GitHub; personal data "Yes" (with a weekly personal-data report built in).
  Install link (Jira + Confluence):
  https://developer.atlassian.com/console/install/3961dc73-a737-4d1f-9383-cb00e17ab910?signature=AYABeC%2FkQzjXrmFaHMFzmOWZYCAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBp98XTtX5Mkh6N%2FM3LQGrNAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMmHMrboUtVHjCjbqQIBEIA7kuUO5j9L35bI5dfGXMQtOOvs89mYTOW2t2swkeIk%2Bj3O6tKYxWf3i67d8wYscQjokYgD2N8xLyFrF0wAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFYPYAT1QJ2IUhYtAkSxS3vAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMemCe4dWEa5z7miMIAgEQgDvtSXWC4QK7MtLudV%2BQYyPiYcW%2BOog0hQvseOJ1JYaKoBt8Wr%2FQxMAJcT9eqbwRLCEagx7cpoSi9%2Fx%2FRgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbkyIyNqs8akm23xE%2BOWTEkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzIL3%2BqsJXT84oMHrECARCAOzbXrPcBiy1EUrQzAeJNN%2F4n7gRuT4HUAYpdFKQLJkMX3pwBqqNTMZ%2F5dfIsINjycjWDicO0VkJH%2B%2BFzAgAAAAAMAAAQAAAAAAAAAAAAAAAAACdjjwx8U04%2Ba6itN46kV3r%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKW16Vyr5Ip2DKakQ%2B1BtIqy7QUsm5EQI%2FvY2dtR7T%2BBLDaUHvke3z9nRhQ6LmzAMo%2FAQD9iphHsGT05%2BbQsCLR9Ik%3D&product=jira&product=confluence
- [ ] Install link tested on a **different, fresh** site (decisiontrail-demo.atlassian.net, installed 8 Dec):
  - [x] Jira and Confluence both installed by one link (after **ticking Confluence**, which starts unticked)
  - [x] Empty register shows the getting-started steps
  - [x] Capture from a page works (Rovo on): tested 8 Dec on the production install at one-atlas-jjmc, because the free decisiontrail-demo site has no Rovo (L33)
  - [x] A conflicting new work item shows "May conflict" in the sidebar (PLAT-33510, L35)
  - [x] Register counts match what was captured (L34, L36)
- [x] No "DEV" / "(Development)" labels on the production install: register, sidebar and byline checked 8–10 Dec (L30–L42)
- [ ] Restricted second user sees only decisions from pages and work items they can open (M3)
- [x] H1 fixed: a user without edit rights cannot change a decision's status (deployed 8 Dec; 6 tests. The live refusal needs the restricted user above)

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
- [x] LICENSE (MIT, matching `package.json`), added 5 Dec
- [x] `tests/` with `npm test` passing (40 tests, 10 Dec)
- [ ] `docs/` updated: these six documents plus the earlier audit set; the remaining-work table shows the final status
- [ ] ~~Automation flow exported to `docs/automation/`~~ Optional since 10 Dec: the README gives the rule step by step
- [x] Repo made public on 5 Dec, after a check of all commits found no secrets (needed for the privacy-policy link)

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
