# Decision Trail — Technical Architecture

**Audit date:** 25 November 2026 (IST)
**Code audited:** `~/codegeist/decision-trail` on the developer's Mac. All 28 tracked source and configuration files were compared byte-for-byte with the copy deployed during development, and they match.
**Git state:** one commit (`5fe7fae`, 24 Nov 2026 16:35 IST). After it, 13 files are modified and 6 are new but not committed, and there is no remote.

Everything below is taken from the source files named. Where something could only be seen on the live site (for example the Automation flow, which is site configuration and not code), that is stated.

---

## 1. Technology stack

| Layer | Technology | Version (installed) | Evidence |
|---|---|---|---|
| Platform | Atlassian Forge (cloud, serverless) | Forge CLI 16.0.0 | developer's terminal output |
| Runtime | Node.js on Forge | `nodejs24.x`, arm64, 256 MB | `manifest.yml` → `app.runtime` |
| Backend SDK | `@forge/api` | 8.5.1 | `node_modules/@forge/api/package.json` |
| Resolvers | `@forge/resolver` | 2.0.2 | same |
| Database | Forge SQL (MySQL-compatible TiDB) via `@forge/sql` | 4.0.11 | same |
| Frontend | UI Kit (`@forge/react`) + `@forge/bridge` | 12.6.0 / 7.4.0 | same |
| React | `react` | 18.3.1 | same |
| AI | Rovo agent (`rovo:agent`) with 5 Rovo actions; all reasoning runs in Rovo | — | `manifest.yml` → `rovo:agent`, `action` |
| Automation | Jira Automation flow using "Use agent" (Rovo) | — | site configuration (not in repo) |
| Language | Plain JavaScript (ES modules, JSX), no TypeScript | — | `src/**/*.js(x)` |

Source size: 25 files, 2,930 lines under `src/`, plus `manifest.yml` (366 lines).

---

## 2. System architecture

```mermaid
flowchart LR
  subgraph Users
    U1[Confluence reader / author]
    U2[Jira user]
  end

  subgraph Atlassian_Cloud["Atlassian Cloud site"]
    subgraph Confluence
      CB[Byline item 'Decisions'<br/>byline.jsx]
      CG[Global page 'Decision Trail'<br/>register.jsx]
    end
    subgraph Jira
      JS[Work item sidebar<br/>jira:issueContext → panel.jsx]
      JG[Global page 'Decision Trail'<br/>register.jsx]
      JA[Jira Automation flow<br/>'Use agent' → comment]
      JE((Jira events:<br/>created / updated))
    end
    subgraph Rovo
      AG[Rovo agent 'Decision Trail'<br/>prompt in manifest.yml]
    end
  end

  subgraph Forge_App["Forge app (one installation, Jira required + Confluence connected)"]
    RES[ui-resolver<br/>src/resolvers/index.js]
    ACT[Rovo actions<br/>src/actions/*.js]
    TRG[drift-check-fn<br/>src/drift/trigger.js]
    CTX[context-status-fn<br/>src/drift/contextStatus.js]
    MIG[run-migrations-fn<br/>src/db/schema.js]
    LIB[lib: atlassian, visibility,<br/>drift, similarity, validate, text]
    DB[(Forge SQL 'main'<br/>decisions, decision_links,<br/>drift_flags, decision_events)]
  end

  U1 --> CB & CG
  U2 --> JS & JG
  CB & CG & JS & JG -- invoke --> RES
  CB & JS -- rovo.open --> AG
  AG -- action calls --> ACT
  JA -- Use agent --> AG
  JE --> TRG
  JS -. header status .-> CTX
  RES & ACT & TRG & CTX --> LIB
  LIB -- asUser / asApp REST --> Atlassian_Cloud
  RES & ACT & TRG & CTX & MIG --> DB
```

**Key design choices (all visible in code):**

1. **One installation shared by Jira and Confluence** (`manifest.yml` → `app.compatibility`: Jira required, Confluence optional). Forge SQL data is per installation, so this is what lets both products read the same decisions.
2. **All AI reasoning happens in Rovo.** The Forge functions are deterministic tools: they read content, validate input, store and query data. No Forge LLM calls exist in the code.
3. **The page or work item always comes from Atlassian's context**, never from AI-filled input, wherever context exists (`src/lib/context.js` → `getSourceFromContext`; resolvers use `context.extension`).
4. **Reads run as the user** (`api.asUser()` throughout `src/lib/atlassian.js` and `src/lib/visibility.js`). The only `asApp()` read is in the Jira event trigger, which has no user (`readIssueSummary(..., { asApp: true })`), and its output is stored as flags, never shown directly.
5. **The app never writes to Jira or Confluence.** Scopes are read-only: `read:page:confluence`, `read:comment:confluence`, `read:jira-work`. The only write into Jira (the Automation comment) is done by Jira Automation, not by the app.

---

## 3. Forge modules (from `manifest.yml`)

| Module type | Key | Handler / resource | Purpose |
|---|---|---|---|
| `rovo:agent` | `decision-trail-agent` | prompt + 5 actions | Capture decisions, answer "why", find related decisions, judge drift |
| `action` (GET) | `get-source` | `get-source-fn` → `index.getSource` | Return page / work item text for extraction |
| `action` (CREATE) | `save-decision` | `save-decision-fn` → `index.saveDecision` | Store one confirmed decision (10 inputs, the Rovo maximum) |
| `action` (GET) | `search-decisions` | `search-decisions-fn` → `index.searchDecisions` | Keyword search for "why" questions |
| `action` (GET) | `get-related-decisions` | `related-decisions-fn` → `index.getRelatedDecisions` | Linked, possibly related and drift-flagged decisions for a work item |
| `action` (UPDATE) | `link-decision` | `link-decision-fn` → `index.linkDecision` | Link a decision to a work item (affects / implements / conflicts) |
| `confluence:contentBylineItem` | `decision-trail-byline` | `byline-ui` → `src/frontend/byline.jsx` | "Decisions" popup on each page |
| `jira:issueContext` | `decision-trail-context` | `panel-ui` → `src/frontend/panel.jsx`; `dynamicProperties` → `context-status-fn` | Sidebar section on every work item, header status ("May conflict", badge) |
| `jira:globalPage` | `decision-register-jira` | `register-ui` → `src/frontend/register.jsx` | Decision Register in Jira (Apps → Decision Trail) |
| `confluence:globalPage` | `decision-register-conf` | `register-ui` (route `decision-trail`) | Same register in Confluence |
| `sql` | `main` | — | Forge SQL database |
| `trigger` | `schema-migration-trigger` | `run-migrations-fn` | Run migrations on install / upgrade |
| `trigger` | `drift-trigger` | `drift-check-fn` → `index.onIssueEvent` | Drift check on `avi:jira:created:issue` / `avi:jira:updated:issue` |
| `scheduledTrigger` | `schema-migration-schedule` | `run-migrations-fn` (hourly) | Safety net for migrations |

All 9 function keys are ≤ 23 characters (Forge limit), and every handler is exported from `src/index.js`.

---

## 4. Module-by-module explanation

### 4.1 Entry point
- **`src/index.js`** re-exports every handler named in the manifest: `getSource`, `saveDecision`, `searchDecisions`, `getRelatedDecisions`, `linkDecision`, `uiResolver`, `runMigrations`, `onIssueEvent`, `issueContextStatus`.

### 4.2 Rovo actions (`src/actions/`)
| File | Function | What it does |
|---|---|---|
| `getSource.js` | `getSource` | Picks the source from context, or a validated `sourceKey` (issue key or numeric page ID). Reads it as the user (`readConfluencePage` / `readJiraIssue`) and truncates to 30,000 characters. Logs a short context summary (`describeContext`). |
| `saveDecision.js` | `saveDecision`, `findSimilar`, `sourceFromKey` | Validates title and decision, chooses the source (context first, then `sourceKey`), and reads source metadata as the user (`getSourceMeta`, which proves access). Checks the exact-duplicate fingerprint, then reworded duplicates from the same source (`isLikelyDuplicate`), then inserts, then links only the work items the user can see. |
| `searchDecisions.js` | `searchDecisions` | Extracts up to 6 terms, gets up to 50 candidates, keeps the ones the user can see (`filterVisibleDecisions`), and returns the top `limit` (1–10, default 5). |
| `getRelatedDecisions.js` | `getRelatedDecisions` | For a work item (input or context), reads the summary as the user and combines three lists: linked decisions, open drift flags, and keyword candidates (accepted or proposed only, score ≥ 2). All are filtered by access. |
| `linkDecision.js` | `linkDecision` | Validates the ref and issue key, requires the decision to be visible and the user to have `EDIT_ISSUES`, then links with type `affects`, `implements` or `conflicts`. |

### 4.3 UI resolvers (`src/resolvers/index.js`)
| Resolver | Used by | Notes |
|---|---|---|
| `getPageDecisions` | byline | Decisions captured from this page, current ones first. No access check, because the user is on the page. |
| `getIssueDecisions` | sidebar | Linked and captured decisions (visible only), plus a hidden count, open drift flags and picker options. |
| `linkDecision` / `unlinkDecision` | sidebar | Requires `canEditIssue` and a visible decision. |
| `checkDrift` | sidebar | Runs the drift check as the user on demand. |
| `linkDrift` / `dismissDrift` | sidebar | Link (`conflicts` / `affects`) or dismiss a flag; requires edit permission on the work item. |
| `getRegister` | register | One access check covers all sources, links and flags. Counts, status filter and keyword filter are applied in JavaScript. |
| `getDecision` | register detail | Shows the decision if its source is visible; links, flags and history events are filtered by work item visibility. |
| `setDecisionStatus` | register detail | accepted / proposed / rejected. Requires the decision to be visible only (see security finding H1). |
| `supersedeDecision` | register detail | Superseded-by or duplicate-of. The new decision must be current, which prevents loops. |

### 4.4 Data access (`src/db/`)
- **`schema.js`** holds the four migrations (`v001`–`v004`) queued once on `migrationRunner`. `ensureSchema()` caches the promise per container, and `runMigrations()` is the trigger handler.
- **`decisions.js`** creates (`insertDecision`), looks up (`findByRef`, `findByFingerprint`), links (`linkIssues`, `unlinkIssue`, `getLinks`, `listAllLinks`), searches (`searchDecisions` + `scoreRow`), lists (`listRecentDecisions`, `listDecisions`, `getDecisionsForSource`, `getDecisionsForIssue`, `getReplaced`), changes status (`setStatus`, `supersede`) and records history (`recordEvent`, `getEvents`). Every query uses bound parameters; the only interpolated values are numeric, clamped `LIMIT`s.
- **`drift.js`** stores and reads flags (`listAcceptedForDrift`, `linkedDecisionIds`, `upsertFlag`, `clearStaleFlags`, `getOpenFlagsForIssue`, `getOpenFlagsForDecision`, `listOpenFlags`, `setFlagStatus`).

### 4.5 Drift detection (`src/drift/`, `src/lib/drift.js`)
- **`lib/drift.js`** is a pure keyword matcher. `decisionProfile` splits each decision into words for the topic it chose, words from its body, and options it rejected (from `alternatives`, plus "instead of X" / "rather than X"). `findDrift` raises at most 5 flags per work item:
  - **conflict:** the work item mentions a rejected option and shares at least one topic word
  - **related:** two or more topic words, or one topic word plus two body words

  Plurals are folded (`stem`), and the reasons quote the work item's own words.
- **`drift/check.js`** (`checkIssueForDrift`) reads the work item, compares it with up to 300 accepted decisions that aren't already linked, upserts the flags and deletes stale open ones.
- **`drift/trigger.js`** (`onIssueEvent`) runs on create, or on update only when summary, description, labels or components change. It reads as the app.
- **`drift/contextStatus.js`** (`issueContextStatus`) sets the sidebar header: "May conflict" lozenge, "N related" lozenge, or a count badge, counting only what the user can see.

### 4.6 Shared libraries (`src/lib/`)
| File | Responsibility |
|---|---|
| `atlassian.js` | Reads as the user: `readConfluencePage` (v2 page + 25 footer comments), `readJiraIssue` (fields + last 50 comments), `getSourceMeta`, `readIssueSummary` (as user or app), `canEditIssue` (`mypermissions`, falling back to a view check), `canSeeIssue`. |
| `visibility.js` | Access checks in batches: `checkAccess` (Confluence `GET /wiki/api/v2/pages?id=…`, then blog posts; Jira `POST /rest/api/3/issue/bulkfetch`), plus `filterVisibleDecisions` and `sourcesOf`. Fails closed. |
| `similarity.js` | `tokens`, `jaccard`, `decisionSimilarity`, `isLikelyDuplicate` (title ≥ 0.75 or title + decision ≥ 0.5). |
| `validate.js` | Regexes (issue key, project key, page ID, date, ref), `clean`, `parseIssueKeys`, `normaliseTags`, `extractTerms`, `cleanUrl` (unused). |
| `text.js` | `storageToText` (Confluence XHTML), `adfToText` (Jira ADF), `truncate`. |
| `context.js` | `getSourceFromContext`, `getAccountId`, `describeContext`. |
| `format.js` | `toAgentResult`: the decision shape the agent sees. |

### 4.7 Frontend (`src/frontend/`, UI Kit only)
| File | Screen | Main parts |
|---|---|---|
| `shared.jsx` | shared | `openAgent` (checks `rovo.isEnabled`, then `rovo.open`), `StatusLozenge`, `DecisionRow`, `STATUS_APPEARANCE`, `LINK_LABEL` |
| `byline.jsx` | Confluence byline popup | List of this page's decisions; Capture / Ask / Refresh buttons |
| `panel.jsx` | Jira sidebar | Drift warnings (`DriftWarning`: Review / Link / Dismiss), decision list with Unlink, hidden-count note, picker + Link, Ask / Capture / Check for drift / Refresh |
| `register.jsx` | Jira and Confluence global page | Counts, Show filter, Search, `DynamicTable` (Ref, Decision, Status, Decided, Source, Work items, Drift, Open), `DecisionDetail` modal (fields, work items, possible drift, replaces, history, status buttons, replacement picker) |

---

## 5. Data model

```mermaid
erDiagram
  decisions ||--o{ decision_links : "linked to work items"
  decisions ||--o{ drift_flags : "flagged on work items"
  decisions ||--o{ decision_events : "history"
  decisions |o--o| decisions : "superseded_by"

  decisions {
    varchar36 id PK
    varchar16 ref UK "D-XXXXXX from UUID"
    varchar255 title
    text decision
    text rationale
    text alternatives
    varchar20 status "proposed|accepted|superseded|rejected"
    varchar255 owner_name
    varchar10 decided_on "YYYY-MM-DD"
    varchar20 source_type "confluence|jira"
    varchar64 source_id "page id or issue key"
    varchar1024 source_url
    varchar255 source_title
    varchar64 project_key
    varchar64 space_key
    varchar512 tags "comma separated"
    varchar36 superseded_by "decisions.id"
    varchar64 fingerprint UK "sha256(title|type|id)"
    varchar128 created_by
    datetime created_at
    datetime updated_at
  }
  decision_links {
    varchar36 id PK
    varchar36 decision_id
    varchar64 issue_key
    varchar20 link_type "affects|implements|conflicts"
    varchar128 created_by
    datetime created_at
  }
  drift_flags {
    varchar36 id PK
    varchar64 issue_key
    varchar36 decision_id
    double score
    varchar512 matched_terms "JSON topic/rejected"
    varchar20 status "open|dismissed|linked"
    datetime created_at
    datetime updated_at
  }
  decision_events {
    varchar36 id PK
    varchar36 decision_id
    varchar32 event "captured|linked|unlinked|status|superseded|duplicate|drift-dismissed"
    varchar512 detail
    varchar128 actor_account_id
    datetime created_at
  }
```

Constraints and indexes (from `src/db/schema.js`):
- **decisions:** unique `ref`, unique `fingerprint`, index on `(source_type, source_id)`, index on `project_key`
- **decision_links:** unique `(decision_id, issue_key, link_type)`, index on `issue_key`
- **drift_flags:** unique `(issue_key, decision_id)`, index on `(issue_key, status)`
- **decision_events:** index on `(decision_id, created_at)`

Forge SQL has no foreign keys, so relationships are enforced in code. IDs are UUIDs made in code, with no AUTO_INCREMENT. "Duplicate of" is stored as `status = 'superseded'` plus a `duplicate` history event.

---

## 6. Data flows

### 6.1 Decision capture (Confluence page or Jira work item)

```mermaid
sequenceDiagram
  actor User
  participant UI as Byline / sidebar (UI Kit)
  participant Rovo as Rovo agent
  participant GS as get-source
  participant SD as save-decision
  participant API as Confluence/Jira REST (asUser)
  participant DB as Forge SQL

  User->>UI: Capture decisions
  UI->>Rovo: rovo.open(prompt "Capture the decisions…")
  Rovo->>GS: get-source (context: contentId / issueKey)
  GS->>API: read page + comments / work item + comments
  API-->>GS: text (only if the user can see it)
  GS-->>Rovo: title, url, text (≤ 30,000 chars)
  Rovo-->>User: numbered decisions + evidence quotes, "which to save?"
  User->>Rovo: "Save both"
  Rovo-->>User: Rovo "Please review / Confirm selected" (CREATE)
  User->>Rovo: Confirm
  Rovo->>SD: save-decision ×N (title, decision, … sourceKey)
  SD->>API: getSourceMeta (proves access)
  SD->>DB: fingerprint match? → reworded match in same source? → insert + 'captured' event
  SD->>API: canSeeIssue for each affected key
  SD->>DB: link visible work items
  SD-->>Rovo: saved:true ref D-XXXXXX, or duplicate:true ref
  Rovo-->>User: refs saved / already recorded
```

### 6.2 Conflict (drift) detection on Jira work items

```mermaid
sequenceDiagram
  participant Jira
  participant TRG as drift-check-fn (asApp)
  participant M as lib/drift findDrift
  participant DB as Forge SQL
  participant SB as Sidebar (context-status-fn + panel)
  actor User
  participant Rovo as Rovo agent

  Jira->>TRG: avi:jira:created:issue / updated (watched fields)
  TRG->>Jira: GET issue (summary, description, labels, components)
  TRG->>DB: accepted decisions (≤300), linked decision ids
  TRG->>M: compare work item words with each decision profile
  M-->>TRG: ≤5 flags (conflict / related)
  TRG->>DB: upsert open flags, delete stale open flags
  User->>SB: opens work item
  SB->>DB: open flags + decisions for this work item
  SB->>Jira: access check (bulkfetch / pages)
  SB-->>User: header "May conflict" / "N related" / badge
  User->>SB: Review with Decision Trail
  SB->>Rovo: rovo.open("Does KEY go against decision D-…?")
  Rovo->>Rovo: get-related-decisions → verdict with quotes
  User->>SB: Link as conflict / Dismiss
  SB->>DB: link (conflicts) + flag 'linked', or flag 'dismissed' + event
```

### 6.3 Jira Automation review (site configuration, not in repo)

Configured in Jira → Automation on 25 Nov 2026 by the developer's account. The flow is **"Decision Trail: review new work items for decision conflicts"** (ID `01a2122f-30d2-7abe-8d74-5201f32087f6`).

```mermaid
flowchart TD
  A[Trigger: Work item created<br/>scope: Mobile Dev MOBL<br/>only user actions trigger] --> B[Use agent: Decision Trail<br/>runs with the flow owner's Rovo connection<br/>agent actions limited to read tools]
  B -->|calls get-related-decisions| C{"agentResponse contains<br/>'Possible conflict with a recorded decision'?"}
  C -- yes --> D[Comment on work item<br/>author: Decision Trail<br/>body: agentResponse + footer<br/>prevent duplicates: on]
  C -- no --> E[Stop — no comment]
```

The agent's prompt in the flow tells it to reply either starting with the exact line "Possible conflict with a recorded decision" (then at most 4 lines: ref and title, quoted conflicting words, next step) or with exactly `NO-CONFLICT`. Each run uses Rovo credits.

### 6.4 Confluence integration

```mermaid
flowchart LR
  P[Confluence page] -->|byline 'Decisions'| BY[byline.jsx]
  BY -->|invoke getPageDecisions<br/>contentId from context| R[ui-resolver]
  R --> DB[(Forge SQL)]
  BY -->|Capture / Ask| RV[Rovo agent]
  RV -->|get-source: v2 page + footer comments, asUser| CF[Confluence REST]
  RV -->|save-decision| DB
  NAV[Confluence Apps → Decision Trail] --> REG[register.jsx]
  REG -->|getRegister / getDecision| R
  R -->|pages?id=… asUser<br/>bulkfetch asUser| AC[Access checks]
```

---

## 7. Cross-cutting concerns

| Concern | How it's handled | Where |
|---|---|---|
| Authentication | Forge handles user identity; the app has no login of its own. `asUser()` calls carry the user. | `@forge/api`, all lib modules |
| Authorization: reading content | Source text is read as the user, so Atlassian enforces permissions | `lib/atlassian.js` |
| Authorization: seeing decisions | A decision is shown only if its source page or work item is visible to the user (batched, fail closed) | `lib/visibility.js`, resolvers, actions, `contextStatus.js` |
| Authorization: changing links | Requires `EDIT_ISSUES` on the work item (`canEditIssue`; falls back to a view check if the permission API fails) | `lib/atlassian.js`, resolvers, `linkDecision.js` |
| Authorization: changing a decision's status | Requires only that the decision is visible (gap, see audit finding H1) | `resolvers/index.js` → `setDecisionStatus`, `supersedeDecision` |
| AI input safety | Inputs are treated as untrusted: length limits, regexes, enum lists; source identity comes from context; Rovo asks the user to confirm CREATE/UPDATE | `lib/validate.js`, actions |
| SQL safety | Bound parameters everywhere; only clamped numeric LIMITs are interpolated | `db/*.js` |
| Errors | Actions return `{ error }` strings the agent can relay; resolvers return `{ ok:false, error }` and the UI shows a `SectionMessage`; triggers log and continue | all handlers |
| Logging | `console.log/warn/error` (Forge logs); a debug context log remains in `getSource` | various |
| Deployment | `forge deploy -e development`; one installation on site `one-atlas-jjmc`, with Jira required and Confluence connected | `manifest.yml`, developer's terminal |
