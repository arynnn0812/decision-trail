# Decision Trail: UI/UX Polish Plan

**Updated:** 1 Dec 2026

**Basis:** live screens checked on 1 Dec at 800 px and 1440 px wide:
- the Jira and Confluence registers
- the decision details for D-49CE2A, D-C56494 and D-6D7CF1
- the MOBL-58 sidebar
- the Confluence byline
- Rovo chat

The source files reviewed are `register.jsx`, `panel.jsx`, `byline.jsx` and `shared.jsx`.

**Rule:** stay on UI Kit (`@forge/react` 12.6.0). It is Atlassian-styled, accessible, and works in light and dark mode. Every component below was confirmed to exist in the installed version:

- `EmptyState`, `Tabs` / `TabList` / `Tab` / `TabPanel`, `Box` + `xcss`
- `Badge`, `Icon`, `Tooltip`, `Lozenge`, `SectionMessage`, `DynamicTable`

**No invented numbers, activity or confidence scores.** Every figure shown comes from the database.

---

## 1. Principles

1. **Lead with the problem the app catches.** The first thing on the register is *work that may go against a decision*, not a table of records.
2. **One word for one idea.** Use "Possible conflict" everywhere a user sees it, never "drift". The internal names (`drift_flags`, `checkDrift`) stay as they are.
3. **Show the evidence, not just the verdict.** Every warning answers three questions:
   - Which work item, with its title?
   - Which decision, with what it says?
   - What exactly matched, quoted?
4. **One next step per warning.** Review with the agent, link it as a conflict, or dismiss it.
5. **Empty is a teaching moment.** Every empty view says what to do next.
6. **Information first, actions last.** In the decision detail, actions sit together at the bottom, and risky ones ask for confirmation.

---

## 2. Decision Register (Jira Apps menu and Confluence Apps)

### Current layout
- Two titles in Jira ("Decision Trail", then "Decision Register").
- A one-line count, "2 accepted · 0 proposed · 1 superseded · 0 rejected".
- Filter, search and buttons, then a table with Ref, Decision, Status, Decided, Source, Work items, Drift and Open.

### Proposed layout

```
Decision Register
Keep track of what your team decided and why, and catch Jira work that goes against it.

[ 2 current decisions ] [ 2 possible conflicts ] [ 2 linked work items ] [ 1 superseded ]   ← tiles; these are today's real values

Tabs:  Needs attention (2) | All decisions | Recent activity

Needs attention
  ⚠ MOBL-62  "Move payments webhooks to a self-managed Kubernetes cluster"
     may go against  D-6D7CF1 · Deploy payments service on AWS ECS Fargate
     The decision chose against Kubernetes; this work item mentions "kubernetes".
     [Review with Decision Trail] [Link as conflict] [Dismiss] [Open work item ↗]
  ...

All decisions  (today's filter + search + table, unchanged behaviour)

Recent activity
  24 Nov 12:00  D-6D7CF1 · conflict warning dismissed on MOBL-59
  24 Nov 11:59  D-6D7CF1 · linked to MOBL-60 (conflicts)
  24 Nov 11:39  D-49CE2A · marked as duplicate of D-6D7CF1      ← real events from the 1 Dec check
```

### Changes, with the data each one needs

| # | Change | Data source | Notes |
|---|---|---|---|
| R1 | Value statement under the heading | static text | Remove the duplicate Jira heading if the module title already shows |
| R2 | Summary tiles: `Box` + `xcss` (padding, border, radius), number in `Heading`, label in `Text` | `getRegister` counts + open flags + distinct linked work items | "Possible conflicts" counts only flags on **accepted** decisions (fixes L5) |
| R3 | `Tabs`: Needs attention / All decisions / Recent activity | – | Default tab: Needs attention if it has any items, otherwise All decisions |
| R4 | Needs attention list | `listOpenFlags` + the work item summary (already fetched by the visibility `bulkfetch`, which asks for `summary`) + decision text | Actions reuse the `linkDrift` and `dismissDrift` resolvers; Review opens the agent with the same prompt as the sidebar |
| R5 | Recent activity (last 15 events) | new `listRecentEvents(limit)` query on `decision_events`, filtered by visible decisions | Leading issue keys in event details are filtered, as in `getDecision` |
| R6 | Table: column widths (`head.cells[].width` as a percentage), refs never wrap; rename the "Drift" column to "Conflicts" | – | |
| R7 | Empty states (`EmptyState`) | – | Fresh site: header "No decisions recorded yet". Description: "1. Open a Confluence page where your team made decisions. 2. Click **Decisions** under the title, then **Capture decisions**. 3. New Jira work is checked against them automatically." Filtered view: "No decisions match this view." plus a **Clear filters** button. |

---

## 3. Decision detail (pop-up)

| # | Change |
|---|---|
| D1 | Top line: status tag · decided date · owner, all on one line |
| D2 | Order: **Decision → Why → Alternatives considered** (rejected options shown as grey tags) **→ Source** |
| D3 | "Used in": linked work items, each with its **title** and relation (affects / implements / conflicts) |
| D4 | "Possible conflicts": work item key + title + the quoted words + *Open work item* |
| D5 | Lineage: "Replaces" and "Replaced by" become buttons that open that decision in the same pop-up |
| D6 | History unchanged (it already reads well) |
| D7 | Actions at the bottom, under a heading "Change this decision". Show only the actions that make sense for the current status. For a **superseded** decision, show one button, *Restore as accepted…*, with a confirmation that names the replacement (fixes B4). Make "Reject" a normal button, not a yellow one. |

---

## 4. Jira sidebar

| # | Change |
|---|---|
| P1 | The warning title stays "May go against D-…". Add one line, "Decision: *Use PostgreSQL instead of MongoDB for the payments service.*", so the reader sees what was decided without opening anything. |
| P2 | Reason: "This work item mentions **mongodb**, which this decision chose against." This is today's wording with the matched word in bold. |
| P3 | Rename the button "Check for drift" to "Check for conflicts" |
| P4 | Empty state: "No decisions linked yet. Decision Trail checks new work against your team's decisions automatically." Plus the existing buttons. |
| P5 | Keep the narrow-width fixes (`Inline shouldWrap`), which are live and verified |

## 5. Confluence byline

| # | Change |
|---|---|
| B1 | Summary line: "2 current decisions, 1 superseded, captured from this page" (instead of "3 decisions captured") |
| B2 | Empty state: "No decisions captured from this page yet. Click **Capture decisions** and Decision Trail will find them for you." |

## 6. Rovo agent wording

| # | Change |
|---|---|
| A1 | When every proposed decision is already recorded, say so with the refs and **don't offer to save them again** (bug B3, seen live on 1 Dec) |
| A2 | Keep the current list format: ref and title in bold, the source link at the end (verified live on 1 Dec) |

---

## 7. Order of work

Each step is one deploy to development, then a live check.

| Step | Changes | Effort |
|---|---|---|
| 1 | R1 + R7 + P4 + B2 (empty states and value statement), P3 + R6 rename, A1 | 2 h |
| 2 | P1 + P2 (sidebar evidence) | 1 h |
| 3 | R2 tiles + R3 tabs + R4 Needs attention | 5 h |
| 4 | D1–D7 detail polish | 2 h |
| 5 | R5 recent activity, R6 column widths | 2.5 h |

**Acceptance for each step:**
- Screenshots at 1440 px and 800 px.
- Nothing cut off.
- Counts match the "All decisions" view.
- No new console errors from the app.
- The checkpoints in PROJECT_FULL_AUDIT.md §3 still hold.
