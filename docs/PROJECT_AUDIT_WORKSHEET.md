# Decision Trail — Project Audit Worksheet

**Audit date:** 25 November 2026 (IST) · **Auditor role:** senior architect / Forge specialist / QA (read-only audit, no code changed)
**Project:** Decision Trail, a Forge app with a Rovo agent, for Atlassian Codegeist 2026 (solo entry by Aryan Aggarwal)
**Code audited:** `~/codegeist/decision-trail` (28 files compared byte-for-byte with the deployed copy: identical)
**Companion documents:** TECHNICAL_ARCHITECTURE.md · TESTING_AND_ACCEPTANCE.md · PROJECT_PROGRESS_TRACKER.md · DEVELOPMENT_ROADMAP.md

Evidence labels used throughout:
- **(code)** read in the source
- **(B)** seen in the browser on the live site, with the date and time in IST
- **(N)** recorded in earlier session notes
- **(M)** mock test, not in the repo

---

## 1. Project overview

Decision Trail keeps a reliable record of the decisions a team makes in Confluence and Jira, and watches new work for anything that goes against those decisions.
- A **Rovo agent** reads a page or work item, picks out the real decisions with evidence quotes, and saves the ones the user confirms.
- The decisions live in a **Decision Register** that appears in both Jira and Confluence.
- In Jira, every work item has a **Decision Trail sidebar** listing linked decisions. It raises a **"May conflict"** warning when the work item mentions an option a decision rejected.
- A **Jira Automation flow** has the agent review each new work item and comment only when there is a possible conflict.

State on 25 Nov 2026:
- deployed to the **development** environment on `one-atlas-jjmc.atlassian.net`
- one shared installation (Jira required, Confluence connected)
- 3 decisions recorded: D-C56494 accepted, D-6D7CF1 accepted, D-49CE2A superseded as a duplicate

## 2. Problem statement

Teams make important choices (technology, architecture, process) in meeting notes and Confluence pages, then lose track of them.
- Months later, nobody can say **why** a choice was made, who made it, or what else was considered.
- New work quietly **drifts** from those decisions. Someone files "store refunds in MongoDB" after the team chose PostgreSQL for exactly the reasons that apply.
- Existing records (ADRs, wiki pages) are written by hand, are easy to skip, and aren't connected to the Jira work they affect.

## 3. Proposed solution

1. **Capture:** the agent extracts decisions from where they're already written, with quotes as evidence. Nothing is saved without the user's confirmation.
2. **Record:** a structured register: title, decision, rationale, alternatives, owner, date, tags, source link, status, superseded-by, history.
3. **Connect:** link decisions to Jira work items as affects, implements or conflicts.
4. **Explain:** answer "why did we…?" from recorded decisions, citing the source.
5. **Guard:**
   - automatic keyword drift detection on every work item
   - an on-demand agent verdict with quotes
   - an optional Automation flow that comments on likely conflicts
6. **Respect permissions:** people only see decisions whose source page or work item they can open.

## 4. Target users

| User | Need | Where they use it |
|---|---|---|
| Tech leads and architects | Record decisions once; see when new work contradicts them | Confluence byline, register, sidebar warnings |
| Developers | Understand why before changing something; avoid rework | Sidebar on their work item, "why" questions |
| Product and engineering managers | One list of what was decided, by whom, and what changed | Decision Register |
| New joiners | Onboard on past choices with sources | Register, agent |

**Primary use case:** a decision made on a Confluence page is captured. Weeks later, a Jira work item that goes against it is flagged automatically, and the team either changes the work or revisits the decision with its owner.

## 5. Product features

All of these are implemented (code). Verification status is in §20–23 and the tracker.

| # | Feature | Entry point |
|---|---|---|
| F1 | Capture decisions from a page or work item (with confirmation) | Byline / sidebar "Capture decisions", or Rovo chat |
| F2 | Exact and reworded duplicate prevention | `save-decision` |
| F3 | "Why" answers with citations | Rovo chat, "Ask Decision Trail" |
| F4 | Decisions affecting a work item (linked, possibly related) | Sidebar "Ask Decision Trail", `get-related-decisions` |
| F5 | Link / unlink decisions to work items | Sidebar picker, agent `link-decision`, drift warnings |
| F6 | Decision Register: list, counts, filters, search, detail, history | Jira and Confluence: Apps → Decision Trail |
| F7 | Status changes, superseded-by, duplicate-of | Register detail |
| F8 | Automatic drift flags (conflict / related) on create and edit | Jira event trigger → sidebar |
| F9 | Sidebar header status ("May conflict", "N related", count badge) | Jira work item sidebar |
| F10 | Agent drift verdict with quotes | Sidebar "Review with Decision Trail" |
| F11 | Automation: agent reviews new work items, comments only on conflict | Jira Automation flow (site configuration) |
| F12 | Permission-aware visibility | All screens and agent actions |

## 6. Technology stack

- **Platform:** Forge on the `nodejs24.x` runtime (arm64, 256 MB)
- **Backend:** `@forge/api` 8.5.1, `@forge/resolver` 2.0.2, `@forge/sql` 4.0.11 (Forge SQL, MySQL-compatible)
- **Frontend:** UI Kit `@forge/react` 12.6.0, `@forge/bridge` 7.4.0, React 18.3.1
- **AI:** Rovo agent plus 5 Rovo actions; no Forge LLM calls
- **Language:** JavaScript (ES modules, JSX); no TypeScript
- **Tooling:** Forge CLI 16.0.0; it needs Node ≥ 22.23.4 locally, which works in the developer's zsh but not in bash, where Node is 22.13.0

Every dependency in `package.json` is used. Details: TECHNICAL_ARCHITECTURE.md §1.

## 7. Repository structure

```
decision-trail/
├── manifest.yml            # Forge modules, functions, resources, scopes, app compatibility
├── package.json            # 6 runtime deps, no scripts, "license": "MIT"
├── package-lock.json
├── .gitignore              # node_modules, .DS_Store, *.log, .env, .env.*
├── AGENTS.md               # Forge's template guidance for AI coding tools (not project docs)
└── src/
    ├── index.js            # exports all 9 handlers
    ├── actions/            # Rovo actions: getSource, saveDecision, searchDecisions, getRelatedDecisions, linkDecision
    ├── resolvers/index.js  # UI resolver: 11 resolver functions
    ├── db/                 # schema.js (migrations), decisions.js, drift.js
    ├── drift/              # check.js, trigger.js, contextStatus.js
    ├── lib/                # atlassian, visibility, drift, similarity, validate, text, context, format
    └── frontend/           # shared.jsx, byline.jsx, panel.jsx, register.jsx
```

**Missing from the repo:**
- README, LICENSE file
- tests and a test script
- CI
- an export of the Automation flow
- a git remote

There are no environment variables or secrets (secret scan: none found).

## 8. Technical architecture

There are three layers:
1. **Atlassian UI and Rovo:** byline, sidebar, two global pages, the agent, and the Automation flow.
2. **The Forge app:** resolvers, actions, triggers, the sidebar-status function, and the libraries.
3. **Forge SQL.**

The app reads Jira and Confluence as the user, never writes to them, and leaves all AI reasoning to Rovo. Diagrams for the system, data model, capture, drift detection, Automation and Confluence integration are in **TECHNICAL_ARCHITECTURE.md §2 and §5–6**.

## 9. Module-by-module explanation

See **TECHNICAL_ARCHITECTURE.md §4** for every file and function. In brief:

| Module | Responsibility | Talks to |
|---|---|---|
| `src/actions/*` | Agent tools: read the source, save, search, related, link | lib, db, Atlassian REST (asUser) |
| `src/resolvers/index.js` | Backend for the four UI screens | db, lib/visibility, lib/atlassian, drift/check |
| `src/db/*` | SQL schema, migrations, all queries (bound parameters) | Forge SQL |
| `src/drift/*` | Event trigger, on-demand check, sidebar header status | lib/drift, db/drift, lib/visibility |
| `src/lib/visibility.js` | Batched "can this user see it" checks, fail closed | Confluence v2 pages, Jira bulkfetch (asUser) |
| `src/lib/drift.js`, `similarity.js` | Keyword drift matcher; word-overlap duplicate test | none (pure functions) |
| `src/lib/atlassian.js`, `text.js` | REST reads and content-to-text conversion | Atlassian REST |
| `src/frontend/*` | UI Kit screens; open the agent with `rovo.open` | resolvers via `invoke`, Rovo via `@forge/bridge` |

## 10. Database and data models

There are four tables (`src/db/schema.js`, migrations v001–v004):
- **`decisions`**
- **`decision_links`**: decision ↔ work item, typed affects, implements or conflicts
- **`drift_flags`**: work item ↔ decision, open, dismissed or linked, with the matched terms stored as JSON
- **`decision_events`**: history

Design notes:
- Forge SQL has no foreign keys, so relationships are enforced in code.
- IDs are UUIDs, and refs are `D-` plus 6 hex characters taken from the UUID.
- A duplicate is stored as `superseded` plus a history event.

ER diagram and indexes: **TECHNICAL_ARCHITECTURE.md §5**.

Data on the dev site (B, 25 Nov):
- **Decisions:** D-C56494 (accepted; linked to MOBL-58 as conflicts), D-6D7CF1 (accepted; linked to MOBL-60 as conflicts), D-49CE2A (superseded, duplicate of D-6D7CF1)
- **Work items:** MOBL-56 and 58–63; MOBL-59 has a dismissed flag; MOBL-61 has the comment with no verdict

## 11. API documentation

### 11.1 Rovo actions (called by the agent; inputs are filled by the LLM and validated server-side)

| Action | Verb | Inputs | Returns | Notes |
|---|---|---|---|---|
| `get-source` | GET | `sourceKey?` (ABC-123 or a numeric page ID) | `{sourceType, sourceId, title, url, text, truncated}` or `{error}` | Context wins over input; read as the user; text ≤ 30,000 characters |
| `save-decision` | CREATE | `title*`, `decision*`, `rationale`, `alternatives`, `status` (proposed/accepted/rejected), `ownerName`, `decidedOn` (YYYY-MM-DD), `tags`, `affectedIssueKeys`, `sourceKey` | `{saved:true, ref, …}` or `{saved:false, duplicate:true, ref, message}` or `{error}` | 10 inputs (the Rovo maximum); Rovo asks the user to confirm |
| `search-decisions` | GET | `query*`, `projectKey?`, `limit?` (1–10) | `{query, terms, count, results[]}` | Rejected decisions excluded; visible ones only |
| `get-related-decisions` | GET | `issueKey?` | `{workItem, linked[], hiddenLinkedCount?, driftFlags[], possiblyRelated[], searchedTerms}` | Read-only, so it also works from Automation |
| `link-decision` | UPDATE | `ref*`, `issueKey?`, `linkType?` (affects/implements/conflicts) | `{linked:true, …}` or `{linked:false, error}` | Requires `EDIT_ISSUES`; Rovo asks the user to confirm |

### 11.2 UI resolvers (`invoke(name, payload)`)

| Name | Payload | Returns |
|---|---|---|
| `getPageDecisions` | none (content ID from context) | `{decisions[]}` |
| `getIssueDecisions` | none (issue key from context) | `{decisions[], hiddenCount, drift[], options[]}` |
| `linkDecision` / `unlinkDecision` | `{ref}` | `{ok}` or `{ok:false, error}` |
| `checkDrift` | none | `{ok, count}` |
| `linkDrift` | `{ref, linkType}` | `{ok}` |
| `dismissDrift` | `{ref}` | `{ok}` |
| `getRegister` | `{status: current/accepted/proposed/superseded/rejected/all, q}` | `{filter, counts, decisions[]}` |
| `getDecision` | `{ref}` | `{ok, decision, links[], hiddenLinks, drift[], events[], replaces[], candidates[]}` |
| `setDecisionStatus` | `{ref, status: accepted/proposed/rejected}` | `{ok}` |
| `supersedeDecision` | `{ref, byRef, reason: superseded/duplicate}` | `{ok}` |

### 11.3 Other functions

| Function | Input | Output |
|---|---|---|
| `drift-check-fn` | Jira created/updated issue event | none (stores flags) |
| `context-status-fn` | `{extension.issue.key}` | `{status: lozenge/badge}` or `{}` |
| `run-migrations-fn` | install/upgrade event, hourly schedule | none |

### 11.4 Atlassian REST used (all as the user unless noted)
- **Confluence:** `GET /wiki/api/v2/pages/{id}`, `/pages/{id}/footer-comments`, `GET /wiki/api/v2/pages?id=…` (access batch), `/blogposts?id=…`
- **Jira:**
  - `GET /rest/api/3/issue/{key}` (also as the app, in the trigger)
  - `/rest/api/3/serverInfo`
  - `/rest/api/3/mypermissions`
  - `POST /rest/api/3/issue/bulkfetch` (access batch)

## 12. Jira integration

1. **Work item sidebar** (`jira:issueContext`, `panel.jsx`). It's on every work item with no setup.
   - **Header:** "May conflict", "N related" or a count badge, via `context-status-fn`.
   - **Body:** drift warnings (Review / Link / Dismiss), linked decisions with Unlink, a hidden-count note, the link picker, and Ask / Capture / Check for drift / Refresh.
2. **Global page** (`jira:globalPage`): Apps → Decision Trail, the register.
3. **Event trigger** (`avi:jira:created:issue`, `avi:jira:updated:issue`): automatic drift flags.
4. **Agent actions:** read work items (`get-source`, `get-related-decisions`) and link decisions (`link-decision`).
5. **Jira Automation flow** (site configuration): the agent reviews new work items and comments.

The `jira:issuePanel` module from earlier builds has been **replaced** by the sidebar. A panel only appeared after someone added it to each work item, so new warnings could go unseen.

## 13. Confluence integration

1. **Byline item "Decisions"** (`confluence:contentBylineItem`, `byline.jsx`): this page's decisions, current ones first, plus Capture / Ask / Refresh.
2. **Global page** (`confluence:globalPage`, route `decision-trail`): the same register as Jira, from the same database, through the shared installation.
3. **Source reading:** v2 page body (storage format → text) plus up to 25 footer comments, as the user.

Not supported: blog posts as a capture source (the v2 *pages* API only), and inline comments.

## 14. AI and Rovo architecture

- **Agent** (`manifest.yml` → `rovo:agent`). Its prompt has sections for capturing, "why" answers, decisions affecting a work item, drift verdicts, and rules:
  - never invent anything
  - names as plain text
  - "D-ref · Title" first
- **Division of labour:**
  - **Rovo (LLM):** decides what counts as a decision, writes the summaries, and judges relevance and conflict.
  - **Forge functions:** deterministic. They read as the user, validate, store, search, and filter by permission.
- **Safety measures:**
  - Every action input is validated (regexes, enum lists, length limits in `lib/validate.js`).
  - The source page or work item comes from the deterministic context.
  - Rovo asks the user to confirm CREATE and UPDATE actions.
  - The prompt requires explicit confirmation before saving, and quotes as evidence.
  - Drift flags are labelled as keyword matches for the agent to judge, not verdicts.
- **In Automation:** the flow's "Use agent" step runs with the flow owner's Rovo connection. Write actions are blocked there; `get-related-decisions` is a read action. Each run uses Rovo credits.

## 15. Decision lifecycle

```mermaid
stateDiagram-v2
  [*] --> proposed: captured as still under discussion
  [*] --> accepted: captured (default)
  [*] --> rejected: captured as rejected
  proposed --> accepted: Mark accepted
  accepted --> proposed: Mark proposed
  proposed --> rejected: Reject
  accepted --> rejected: Reject
  rejected --> accepted: Mark accepted
  accepted --> superseded: Superseded by / Duplicate of (a current decision)
  proposed --> superseded: Superseded by / Duplicate of
  superseded --> accepted: Mark accepted (clears superseded_by)
```

Every change writes a `decision_events` row (captured, status, superseded, duplicate, linked, unlinked, drift-dismissed) with the actor's account ID. History exists only from 24 Nov 2026, when the events table was added.

## 16. Duplicate detection mechanism

`save-decision` runs three checks in order (code: `actions/saveDecision.js`, `lib/similarity.js`, `db/decisions.js`):
1. **Exact match:** `fingerprint = sha256(normalised title | source type | source id)`. It has a unique index, so the database also blocks a racing insert. If the match was superseded, the reply names the decision that replaced it.
2. **Reworded match (same source only):** Jaccard word overlap against up to 50 decisions from the same page or work item. It's a duplicate if the title overlap is ≥ 0.75, or title plus decision text is ≥ 0.5. Short titles alone ("Use MySQL" vs "Use PostgreSQL") are not enough. Current matches are preferred; a superseded match points to its replacement.
3. Otherwise the decision is inserted.

**Managing duplicates after the fact:** Register → Open → "Replaced by, or duplicate of" → **Duplicate of selected**. The decision becomes superseded, with a "duplicate of D-…" history entry.

Limits:
- duplicates across *different* sources aren't detected
- a wrongly blocked decision can't be force-saved (Rovo's 10-input limit)
- the reworded check is verified only by mock tests (tracker T12)

## 17. Conflict detection mechanism

There are two complementary layers:
1. **Deterministic flags** (`lib/drift.js`, no AI). For each accepted decision the matcher builds three word sets: **topic** (title + tags, without the rejected part), **body** (decision text), and **rejected options** (from `alternatives`, plus "instead of X" / "rather than X").
   - A work item is a **conflict** if it mentions a rejected option and shares a topic word.
   - It is **related** if it shares ≥ 2 topic words, or 1 topic word plus 2 body words.
   - Plurals are folded, and generic work words are ignored.
   - At most 5 flags are kept per work item; decisions already linked are skipped; a dismissed flag never reopens.
   - It runs on create, on edits to watched fields, and on demand.
2. **AI verdict** (Rovo). "Review with Decision Trail" or the Automation flow asks the agent, which calls `get-related-decisions`, gives a verdict ("goes against", "carries it out", "related but fine", "not related"), and must quote the work item's words.

Known limits:
- keyword matching misses synonyms and paraphrases
- a conflict needs the rejected option to be named in the decision
- work items aren't re-scanned when a new decision is accepted

## 18. Jira Automation workflow

**Status: implemented and live-tested (B, 25 Nov 2026). It is site configuration and not in the repository.**

| Setting | Value |
|---|---|
| Name | Decision Trail: review new work items for decision conflicts |
| ID | `01a2122f-30d2-7abe-8d74-5201f32087f6` |
| Trigger | Work item created; only user actions trigger it |
| Scope | Single space: Mobile Dev (MOBL) |
| Actor | Automation for Jira |
| Step 1 | **Use agent:** Decision Trail, using the owner's Rovo connection (Aryan Aggarwal); "let this agent take actions" off |
| Step 2 | **Condition:** `{{agentResponse}}` contains `Possible conflict with a recorded decision` |
| Step 3 | **Comment on work item:** author "Decision Trail"; body `{{agentResponse}}` plus an italic footer; prevent duplicates on |

The agent prompt in step 1:

> Review Jira work item {{issue.key}} ("{{issue.summary}}") for decision drift. Call get-related-decisions with issueKey {{issue.key}}, then decide whether this work item goes against any accepted decision. If it does, start your reply with this exact line: Possible conflict with a recorded decision. Then add at most 4 short lines: the decision ref and title, the words from the work item that conflict with it (quoted), and the next step (change the work item, or revisit the decision with its owner). Never claim a conflict you cannot quote from the work item. If nothing goes against a decision, reply with exactly: NO-CONFLICT

Results:
- **MOBL-62:** commented (correct verdict).
- **MOBL-63:** no comment (correct).
- **MOBL-61:** commented without a verdict, from the first template, which used `.replace()`. The agent's answer itself was correct.

## 19. User journey

1. **Capture.** A tech lead writes "We will use PostgreSQL instead of MongoDB…" on a Confluence page and clicks **Decisions → Capture decisions**.
   - The agent lists the decisions with quotes, and the lead says "Save both" and confirms.
   - The agent replies "Saved as D-C56494, D-6D7CF1".
2. **Browse.** Anyone opens **Apps → Decision Trail** in Jira or Confluence.
   - They filter and search, open D-C56494 to see the rationale, alternatives, owner, linked work items and history, and can mark a duplicate or a superseded decision.
3. **Drift.** A developer creates "Store refund records in MongoDB" in MOBL.
   - Within seconds the sidebar header says **May conflict**.
   - The Automation flow comments as Decision Trail, quoting the conflicting words and suggesting the next step.
4. **Resolve.** The developer clicks **Review with Decision Trail**, gets a verdict with quotes, then **Link as conflict**, or **Dismiss** if it's a false alarm. Either way the action is recorded.
5. **Explain.** Months later someone asks "Why did we choose PostgreSQL?" and gets D-C56494's rationale and a source link. This only works if they can open that page.

## 20. Existing implementation status

From PROJECT_PROGRESS_TRACKER.md (41 tasks): **21 COMPLETE · 7 UNVERIFIED · 3 PARTIAL · 10 MISSING · 0 BLOCKED**.

| Measure | Product features (30 tasks) | Whole project (41 tasks) |
|---|---|---|
| Implementation (COMPLETE + UNVERIFIED) | 93% | 68% |
| Verified completion (COMPLETE) | 70% | 51% |

What each label means here:
- **Deployed:** the current code is deployed to development. The developer confirmed `forge deploy` on 25 Nov 15:20 and 15:28, and the live behaviour matched the new code.
- **Production:** not deployed.

## 21. Completed features (implemented and verified live)

| Feature | Tracker |
|---|---|
| Decision extraction | T01 |
| Saving with confirmation | T02 |
| Schema | T03 |
| Shared Jira + Confluence installation | T04 |
| Byline | T06 |
| Jira sidebar | T07 |
| Link / unlink | T08 |
| Agent `link-decision` | T09 |
| `get-related-decisions` | T10 |
| Exact duplicate block | T11 |
| Jira register list and filters | T14 |
| Detail view | T16 |
| Duplicate-of / superseded-by | T18 |
| History | T19 |
| Confluence register | T20 |
| Drift on create | T21 |
| Check for drift | T23 |
| Link as conflict / dismiss | T24 |
| Sidebar header status | T25 |
| Agent drift verdict | T26 |
| Automation flow | T27 |

## 22. Partially completed features

| Item | What exists | What's missing |
|---|---|---|
| Error handling (T30) | Error strings from every handler; UI error messages | No warning when access checks fail and results are hidden; nothing at all when Rovo is unavailable, beyond a message |
| Version control (T32) | Local git, 1 commit | Recent work uncommitted; no remote |
| Demo data (T36) | 1 page, 3 decisions, 7 work items | A realistic multi-page story; MOBL-61 cleanup |

**UNVERIFIED** (implemented, not seen working live):

| Tracker | Feature |
|---|---|
| T05 | "Why" answers after the permissions change |
| T12 | Reworded duplicates |
| T13 | Duplicate message naming the replacement |
| T15 | Register search |
| T17 | Accept / propose / reject buttons |
| T22 | Drift on edit |
| T28 | Restricted-user permissions |

## 23. Missing features

| Tracker | Item |
|---|---|
| T29 | Edit-permission rule for status changes |
| T31 | Automated tests in the repo |
| T33 | README |
| T34 | LICENSE file |
| T35 | Automation flow export |
| T37 | MOBL-61 comment cleanup |
| T38 | Production deploy and install link |
| T39 | Fresh-site test |
| T40 | Demo video |
| T41 | Devpost submission |

## 24. Known bugs and technical debt

| # | Item | Evidence | Impact |
|---|---|---|---|
| K1 | MOBL-61 has a "Decision Trail review" comment with no verdict | (B) 25 Nov 15:42 | Looks broken in a demo |
| K2 | Test 5 named the superseded copy (D-49CE2A) instead of D-6D7CF1 | (B) 24 Nov; fixed in code, not re-verified | Confusing message |
| K3 | Register's first load took about 10–15 s | (B) 25 Nov 15:20 (empty table after 9 s, data by 15 s) | Feels slow; will grow with data |
| K4 | Register Ref column wraps ("D-6D7CF" / "1") in narrow windows | (B) 24 Nov | Cosmetic |
| K5 | History starts on 24 Nov 2026; older decisions say "No history recorded yet" | (code) v004 migration | Gap for the oldest records |
| K6 | Lists are capped without saying so: register 500, links 5,000, flags 2,000, per work item 50, picker 50, page duplicates 50 | (code) `db/*.js` | Silent truncation at scale |
| K7 | `cleanUrl()` is defined but never used | (code) `lib/validate.js` | Dead code; URLs not scheme-checked |
| K8 | Day-1 debug log of context in `get-source` | (code) `actions/getSource.js` line 15 | Log noise; IDs and URLs in logs |
| K9 | Helpers duplicated: `now()` in two files, three stop-word lists | (code) `db/decisions.js`, `db/drift.js`, `lib/validate.js`, `lib/similarity.js`, `lib/drift.js` | Maintainability |
| K10 | Hourly migration schedule is mostly redundant with `ensureSchema()` | (code) `manifest.yml` | Extra invocations |
| K11 | Writes and their history rows aren't in one transaction | (code) `insertDecision`, `setStatus`, `supersede` | Rarely, a change could lack its history row |
| K12 | No TypeScript or JSDoc types | (code) | Harder refactoring |

## 25. Security audit

Severity scale: Critical / High / Medium / Low. **No Critical findings.**

| ID | Severity | Finding | Evidence | Recommendation |
|---|---|---|---|---|
| H1 | **High** | Anyone who can *see* a decision can change its status, reject it, supersede it or mark it a duplicate. No edit permission is required. | `resolvers/index.js` → `setDecisionStatus`, `supersedeDecision` (only `checkAccess`) | Require edit rights on the source, or creator/admin (roadmap P1-2). History already records the actor. |
| H2 | **High** (project risk) | Most of the code is uncommitted and there's no remote backup. | `git status`: 13 modified, 6 untracked; `git remote -v` empty | Commit and push to a private repo today (P0-1) |
| M1 | Medium | **Prompt injection.** Page and work item text (including anyone's comments) goes to the agent and could steer it, for example to propose misleading decisions. In Automation, a work item's author could steer the comment text posted as "Decision Trail". | `get-source` returns the full text; the flow posts `{{agentResponse}}` | Existing mitigations: user confirmation for CREATE/UPDATE, server validation, source from context, read-only tools in Automation. Add: limit the comment to the lines that start with "D-" refs; tell the agent to treat source text as data. |
| M2 | Medium | `canEditIssue` falls back to "can view" if the permission API fails, which fails open. | `lib/atlassian.js` lines 177–189 | Fail closed (P2-2) |
| M3 | Medium | Permission filtering never tested with a restricted user on the live site. | Mock only (13/13) | P0-4 |
| M4 | Medium | Access checks can make many sequential REST calls on the register (500 decisions, 5,000 links, 2,000 flags). The resolver has a 25 s limit. | `lib/visibility.js` loops; K3 | Parallelise and page (P2-1) |
| M5 | Medium | The drift trigger listens to every created or updated work item on the site and reads it as the app. | `manifest.yml` trigger; `drift/trigger.js` | Skip projects without decisions (P2-6). Flags are only *shown* after per-user checks. |
| M6 | Medium | The Automation flow depends on one person's Rovo connection and spends Rovo credits on every new MOBL work item. | Flow settings | Document it; keep the scope narrow; consider a team owner |
| M7 | Medium | No automated tests in the repo. | No `tests/` | P1-3 |
| L1 | Low | Debug context log (IDs and URLs) in `get-source`. | K8 | Remove |
| L2 | Low | Source URLs from context are stored and rendered as links without a scheme check (`cleanUrl` unused). The context comes from Atlassian, so the risk is low. | `saveDecision.js` → `meta.url`; `register.jsx` `Link` | Apply `cleanUrl` |
| L3 | Low | The blog-post access check needs the `read:blogpost:confluence` scope, which isn't declared, so it always fails (and fails closed). | `lib/visibility.js`; `manifest.yml` scopes | Remove it, or add the scope and blog-post support |
| L4 | Low | Ref = 6 hex characters; a collision on the unique index makes the save fail, with no retry. | `db/decisions.js` `makeRef` | Retry (P2-5) |
| L5 | Low | Drift counts on the register include open flags for decisions that are no longer accepted. | `db/drift.js` `listOpenFlags` | Filter by status (P2-7) |
| L6 | Low | `unlinkIssue` records an event even when nothing was removed; `linkIssues` may record duplicate "linked" events. | `db/decisions.js` | Check affected rows |

**Strengths confirmed in code:**
- **Least privilege:** 3 read-only scopes, and the app never writes to Jira or Confluence.
- **Reads as the user:** every content read uses `asUser()`; the one `asApp()` read is in the trigger, and its results are filtered before anyone sees them.
- **Parameterised SQL:** every query binds its values; only clamped numeric LIMITs are interpolated.
- **Validated inputs:** issue keys, page IDs, refs, dates, enum lists and lengths are all checked.
- **Trusted source identity:** the source comes from Atlassian's context, not from AI input.
- **Edit checks before linking:** `EDIT_ISSUES` is required.
- **Fail-closed visibility:** if an access check fails, the decision stays hidden.
- **No secrets** in the repo; `.env` is git-ignored.

## 26. Testing strategy

Current state:
- manual browser verification of all six acceptance scenarios and 16 more checks
- mock tests run during development but not committed

Recommended strategy:
1. **Unit tests** (`node:test`): the duplicate and drift matchers, validation, text conversion.
2. **Handler tests with fake Forge modules:** save-decision paths, resolvers and guards, the visibility filter, trigger filtering, sidebar status.
3. **A pre-deploy checklist:** `npm test`, `forge lint`, deploy, then a 10-minute browser smoke test (Tests 1–6).
4. **A security test** with a second, restricted user, before submission.
5. **A performance check** with about 200 seeded decisions.

Full details: TESTING_AND_ACCEPTANCE.md.

## 27. Hackathon acceptance criteria

| Test | Result | Note |
|---|---|---|
| 1. Jira panel shows the full "accepted", title underneath | PASS (with note) | Now in the work item sidebar |
| 2. Jira app shows 3 decisions and a Show filter | PASS (with note) | Now 2 current, after Test 3 by design |
| 3. Mark D-49CE2A as a duplicate of D-6D7CF1 | PASS | |
| 4. Confluence shows the same data | PASS | |
| 5. Re-capture creates no duplicates and names D-C56494 and D-6D7CF1 | PARTIAL | No duplicates; named D-49CE2A instead of D-6D7CF1; fix not re-run |
| 6. Automation reviews new work items and comments only on conflict | PASS (after fix) | MOBL-61 comment needs cleanup; flow not in repo |

## 28. Deployment process

**Current: development only.**
1. Use zsh: `exec zsh`. The Forge CLI needs Node ≥ 22.23.4, and bash has 22.13.0.
2. `cd ~/codegeist/decision-trail`
3. `forge lint`, then `forge deploy -e development`
4. Run `forge install --upgrade` only when Forge says scopes or permissions changed.
5. **First install** (already done): `forge install` into Jira first, then `forge install --product confluence` to connect Confluence to the same installation.
6. Logs: `forge logs -e development --limit 200`
7. **Automation flow:** created by hand in Jira → Automation.

**Production (not done; roadmap P0-3):** `forge deploy -e production`, enable sharing to get an install link, then install on a separate site.

## 29. Environment setup instructions

1. macOS with zsh as the default shell (already set).
2. Node via nvm, ≥ 22.23.4, which the Forge CLI requires.
3. Forge CLI: `npm install -g @forge/cli` (installed under `~/.npm-global`; version 16.0.0).
4. `forge login` with an Atlassian API token. Type the token yourself in Terminal and never paste it anywhere else.
5. A developer site with Jira, Confluence and Rovo enabled: `one-atlas-jjmc.atlassian.net`. Rovo must be on for the agent and for "Use agent" in Automation.
6. `npm install` in the project folder, then deploy and install as in §28.
7. Optional: the Automation flow (§18), which needs the installer's own Rovo connection.

## 30. Future improvements

See DEVELOPMENT_ROADMAP.md P2 and P3. The most valuable after submission:
- re-scan work items when a decision is accepted
- duplicate detection across sources
- a "save anyway" path for wrongly blocked duplicates
- blog posts and inline comments as sources
- an explicit "duplicate" status
- paging
- owner notifications
- Marketplace readiness (privacy, data deletion, admin settings)

## 31. Final project readiness assessment

| Question | Answer |
|---|---|
| Does the product work end to end? | **Yes, on the development site.** Capture, register, links, automatic drift flags, agent verdicts and the Automation comment were all seen working on 24–25 Nov 2026. |
| Ready for a hackathon **demonstration**? | **Yes, after a short preparation pass:** commit and back up (P0-1), the regression check of capture and "why" (P0-2), cleaning up MOBL-61, and the demo dataset (P1-5). |
| Ready for **submission**? | **Not yet.** Missing: production build and install link, fresh-site and restricted-user test, README and LICENSE, demo video, Devpost write-up. 25 days remain until the 20 Dec target. |
| Ready for **production** use? | **No.** It needs the edit-permission rule (H1), a fail-closed permission fallback (M2), proven restricted-user behaviour (M3), committed tests (M7), register performance and paging (M4), and data deletion on uninstall plus a privacy statement. |
| Overall technical assessment | The architecture is sound and fits Forge well: deterministic, permission-aware tools around a Rovo agent; least-privilege, read-only scopes; parameterised SQL; and a clear split between keyword flags and AI verdicts. The main risks are process risks (uncommitted code, no tests, nothing in production yet), plus one real authorization gap (H1). None of them needs a redesign. |
