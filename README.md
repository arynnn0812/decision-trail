# Decision Trail

**Keep your team's decisions alive, and catch Jira work that goes against them.**

Decision Trail is a Forge app for Jira and Confluence with a Rovo agent at its core. It finds the decisions your team makes in Confluence pages and Jira work items, and keeps them in one register with their reasons and history. It then checks new work against them automatically.

> Built for Atlassian Codegeist 2026, in the category Apps for Software Teams, with a Rovo agent.

**[Install Decision Trail](https://developer.atlassian.com/console/install/3961dc73-a737-4d1f-9383-cb00e17ab910?signature=AYABeC%2FkQzjXrmFaHMFzmOWZYCAAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBp98XTtX5Mkh6N%2FM3LQGrNAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDMmHMrboUtVHjCjbqQIBEIA7kuUO5j9L35bI5dfGXMQtOOvs89mYTOW2t2swkeIk%2Bj3O6tKYxWf3i67d8wYscQjokYgD2N8xLyFrF0wAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgFYPYAT1QJ2IUhYtAkSxS3vAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMemCe4dWEa5z7miMIAgEQgDvtSXWC4QK7MtLudV%2BQYyPiYcW%2BOog0hQvseOJ1JYaKoBt8Wr%2FQxMAJcT9eqbwRLCEagx7cpoSi9%2Fx%2FRgAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAbkyIyNqs8akm23xE%2BOWTEkAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAzIL3%2BqsJXT84oMHrECARCAOzbXrPcBiy1EUrQzAeJNN%2F4n7gRuT4HUAYpdFKQLJkMX3pwBqqNTMZ%2F5dfIsINjycjWDicO0VkJH%2B%2BFzAgAAAAAMAAAQAAAAAAAAAAAAAAAAACdjjwx8U04%2Ba6itN46kV3r%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADKW16Vyr5Ip2DKakQ%2B1BtIqy7QUsm5EQI%2FvY2dtR7T%2BBLDaUHvke3z9nRhQ6LmzAMo%2FAQD9iphHsGT05%2BbQsCLR9Ik%3D&product=jira&product=confluence)** (Jira + Confluence, one installation; tick Confluence when installing)

---

## The problem

Software teams make important decisions all the time: "use PostgreSQL, not MongoDB", "deploy on Fargate, not Kubernetes". Those decisions end up buried in design pages, meeting notes and comment threads. Weeks later:

- someone opens a ticket that quietly reverses a decision, and nobody notices until the work is half done;
- a new teammate asks "why did we pick this?" and nobody can find the answer;
- the same debate happens again, because the old one can't be found.

Confluence pages and Jira comments record decisions, but they don't **watch** them.

## What Decision Trail does

| Where | What you get |
|---|---|
| **Confluence page**, under the title: *Decisions* | See the decisions captured from this page. **Capture decisions** asks the agent to find them; it lists each one with the sentence it came from and saves nothing until you confirm. Decisions that are already recorded are recognised, not saved twice. |
| **Rovo agent** "Decision Trail" | Captures decisions; answers "Why did we choose X?" with a link to the source; tells you which decisions affect a work item and whether it goes against one; links decisions to work items. |
| **Jira work item sidebar** | Shows the decisions linked to the work item. Warns **"May go against D-…"** when the work mentions an option a decision rejected, shows what was decided and why it was flagged, and offers **Review with Decision Trail**, **Link as conflict** or **Dismiss**. |
| **Decision Register** (Jira Apps menu, Confluence Apps) | Tiles with real counts; a **Needs attention** list of work that may go against accepted decisions; all decisions with filters and search; each decision's details, linked work, replacements and full history. |
| **Automatic checks** | New Jira work items, and edits to a work item's title, description, labels or components, are checked against accepted decisions in the background. |
| **Lifecycle** | Decisions are *proposed*, *accepted*, *rejected* or *superseded*. Mark one as superseded by, or a duplicate of, a newer decision, and both sides show the link. |

### What makes it different

- **Decisions become living constraints.** New work is checked against them automatically, so you find out *before* the work is done.
- **Evidence, not guesses.** Every capture quotes its source sentence. Every warning quotes the words that matched and what was decided.
- **Low noise.** Unrelated work gets no warning. The optional Jira Automation recipe comments only when there's a possible conflict.
- **Permission-aware.** People see a decision only if they can open the page or work item it came from. Changing a decision needs edit rights on that source.

## Try it in two minutes

**You need:** a Jira and Confluence Cloud site where you're an admin, with **Rovo turned on**.

1. **Install:** open the install link above, click **Get app** and choose your site. **Tick Confluence** under "Select any additional Atlassian apps". It starts unticked, and without it you get Jira only. One installation then covers both.
2. **Write a page.** Create a Confluence page with a decision or two, for example:
   > We will use PostgreSQL instead of MongoDB for the payments service, because we need multi-row transactions. Decided by Priya on 2026-11-18.
3. **Capture:** under the page title, click **Decisions**, then **Capture decisions**. Check what the agent found and confirm.
4. **Go against it:** create a Jira work item such as *"Store payment ledger entries in MongoDB"*. Open it: the **Decision Trail** section in the sidebar shows **May go against D-…** and explains why.
5. **See the register:** in Jira, open **Apps → Decision Trail**. The new work item is in **Needs attention**.

## How it's built

Everything runs on **Atlassian Forge**. No external servers, no egress, no analytics.

| Part | Forge features |
|---|---|
| Agent | `rovo:agent` with 5 actions: `get-source`, `save-decision`, `search-decisions`, `get-related-decisions`, `link-decision` |
| Screens (UI Kit) | `confluence:contentBylineItem`, `jira:issueContext` (with a header status), `jira:globalPage`, `confluence:globalPage` |
| Data | **Forge SQL**: `decisions`, `decision_links`, `drift_flags`, `decision_events`, with versioned migrations |
| Background | `trigger` on Jira work items created or updated (conflict check); `scheduledTrigger` for migrations (hourly) and the personal-data report (weekly) |
| Shared install | One app, compatible with Jira (required) and Confluence (optional), so both products share one database |

**Conflict detection** compares a work item's words with each accepted decision's topic, decision text and **rejected alternatives**:
- **"May go against":** the work mentions an option the decision chose against, and shares at least one topic with it.
- **"May relate to":** the work shares enough topic words with the decision without mentioning a rejected option.

**Duplicate detection:** each capture is checked against an exact fingerprint and a similarity score of title and text, so reworded copies are caught too.

**Permissions:** reads go through the Jira and Confluence APIs *as the user* (`bulkfetch` for work items; the v2 pages API for pages), and anything the user can't open is hidden. If an access check fails, nothing is shown.

### Optional: automatic comments with Jira Automation

On a site with Rovo, you can add a Jira Automation rule that asks the Decision Trail agent to review each new work item, and comments **only** when it finds a possible conflict:

1. **Trigger:** *Work item created* (limit it to the projects you want).
2. **Action:** *Use agent* → **Decision Trail**, with a prompt like: *"Review work item {{issue.key}} ("{{issue.summary}}") for decision drift. Call get-related-decisions with issueKey {{issue.key}}. If it goes against an accepted decision, start your reply with: Possible conflict with a recorded decision, then give the decision ref and title and the conflicting words, quoted. Otherwise reply exactly: NO-CONFLICT"*
3. **Condition:** `{{agentResponse}}` contains *Possible conflict with a recorded decision*.
4. **Action:** *Comment on work item* with `{{agentResponse}}`.

Each run uses Rovo credits of the rule's owner.

## Privacy and permissions

| Permission | Why |
|---|---|
| `read:page:confluence` | Read the page you capture from; check who can view or edit a page |
| `read:comment:confluence` | Include page comments when capturing |
| `read:jira-work` | Read work items to check them against decisions; check view and edit rights |
| `report:personal-data` | Weekly report of stored account IDs to Atlassian, as Atlassian requires; closed accounts are erased |

All data stays in your site's Forge SQL database. See the full [privacy policy](docs/PRIVACY.md).

## Development

```
npm install
forge deploy -e development
forge install -e development --site <your-site>.atlassian.net --product jira
npm test
```

- `npm test` runs the test suite with Node's built-in test runner; no Atlassian site is needed (see [`tests/README.md`](tests/README.md)).
- Requirements: Node 22 or newer and the Forge CLI.

## Troubleshooting

- **App screens stay on "loading"** while the rest of Jira works: your network may be blocking `*.cdn.prod.atlassian-dev.net`, where Forge serves app screens. Some ISP or router DNS servers refuse it. Switching DNS to `1.1.1.1` fixed it during development.
- **Capture or "Ask Decision Trail" doesn't open a chat:** these need Rovo turned on for the site. The register, the sidebar warnings and the automatic checks don't use Rovo.

## Project documents

- [`docs/PROJECT_FULL_AUDIT.md`](docs/PROJECT_FULL_AUDIT.md): audit of the code, integrations and security
- [`docs/TESTING_AND_BUG_REPORT.md`](docs/TESTING_AND_BUG_REPORT.md): what was tested live and in code, with results
- [`docs/PRIVACY.md`](docs/PRIVACY.md): privacy policy

## Licence

[MIT](LICENSE) © 2026 Aryan Aggarwal
