# Decision Trail: Judge Demo Script

**Target length:** 4:30 (Devpost limit: under 5:00). The video must be **Public** on YouTube.
**Tone:** show, don't explain. One idea per scene. No code on screen except one quick architecture slide at the end.
**Rule:** everything shown is real. Decisions come from a real Confluence page captured live by the agent. Warnings come from real Jira work items. Waiting time for Rovo is cut in editing; nothing is simulated.

---

## 0. Where to record (decide before 15 Dec)

| Option | Pros | Cons |
|---|---|---|
| **A. Second developer site with the production install (recommended)** | No "DEV" / "(Development)" labels; fresh data, so history is complete; it's exactly what judges get; doubles as the fresh-site test (C3) | The Automation flow must be recreated there (import the exported rule, M4); one extra hour |
| B. Current site, development install | Already set up | Shows "DEV" tags; old records have no history; leftover flags must be tidied |

Forge appears to allow the production version to be installed next to the development version on the same site. But each installation has its own database, so the production copy would start empty. Both copies would also appear side by side (two registers, two sidebars), which is confusing on video. Using a separate site avoids this. **Never uninstall the development version from the current site:** that removes its data and the verified checkpoints.

---

## 1. Demo data to prepare (real, created by Aryan)

**Confluence page** in a software space, titled **"Notifications service: design review"**. Suggested text:

> We will use Amazon SQS instead of Kafka for notification jobs, because the team already runs SQS and the volume is low. Decided by Neha Verma on 2026-12-10.
>
> Push notifications will go through Firebase Cloud Messaging rather than a self-hosted push gateway, so we don't maintain certificates for two platforms.
>
> Open question: should marketing emails share the same queue?

The page gives:
- two clear decisions, each with a rejected alternative (Kafka, self-hosted gateway), for conflict detection;
- one open question, to show the agent doesn't invent decisions.

**Jira work items** (project in the Automation scope, e.g. MOBL), created **during** recording:

| Work item | Why |
|---|---|
| "Set up a Kafka cluster for notification jobs" | Conflicts with the SQS decision (shares *notification jobs*, mentions *Kafka*) |
| "Fix the typo on the login screen" | Unrelated; shows that **no** warning and **no** comment appear |

**For the lifecycle scene**, prepared beforehand: one decision superseded by a newer one, so "Replaces / Replaced by" and history are visible. Either:
- capture a second page that changes one decision ("Switch notification jobs to SQS FIFO queues"), then mark the old one *Superseded by* the new one; or
- use the existing D-49CE2A → D-6D7CF1 pair if recording on the current site.

**Before recording:**
- [ ] Browser window 1440 × 900 or larger; zoom 100%; bookmarks bar hidden; notifications off
- [ ] Mac DNS still 1.1.1.1 (the Forge screens load)
- [ ] Rovo on for the site; the Decision Trail agent appears in Rovo chat
- [ ] Automation flow enabled, scoped to the demo project, comments only on possible conflict
- [ ] The register has no leftover flags you don't want on screen
- [ ] Rehearse twice and time each scene

---

## 2. Script

| Time | Scene | On screen | Voice-over (say roughly this) |
|---|---|---|---|
| 0:00–0:25 | **The problem** | The Confluence page, scrolling slowly | "Teams make important decisions in pages and meetings. Weeks later, a new ticket quietly reverses one, and nobody notices until the work is half done. Decision Trail keeps decisions alive and checks new work against them." |
| 0:25–0:45 | **The register** | Decision Register: tiles (current decisions, possible conflicts…), the *Needs attention* tab | "This is the team's decision register in Jira and Confluence: what was decided, its status, and the work that may go against it." |
| 0:45–1:45 | **Capture** | Page → **Decisions** under the title → **Capture decisions** → Rovo proposes both decisions with quoted evidence and skips the open question → confirm → byline now lists them with refs | "The Decision Trail agent reads the page and proposes the decisions it finds, each with the sentence it came from, including what was rejected. It skips the open question, because that isn't a decision. I confirm, and they're recorded." *(Optional, 10 s: click Capture again: "already recorded, nothing saved".)* |
| 1:45–2:40 | **New work is checked** | Create "Set up a Kafka cluster for notification jobs" → open it → sidebar header shows **May conflict** → expand the warning: decision text + "mentions **kafka**, which this decision chose against" → (cut) the Automation comment appears | "Now someone opens a ticket to set up Kafka. Before anyone starts, Decision Trail flags it: we decided on SQS instead of Kafka, and here's the exact reason. A Jira Automation flow also asks the agent to review new tickets and comments only when there's a real conflict." |
| 2:40–2:55 | **No noise** | Create "Fix the typo on the login screen" → no warning, no comment | "Unrelated work gets no warning and no comment, so the signal stays trustworthy." |
| 2:55–3:35 | **Explain and resolve** | Kafka item → **Review with Decision Trail** → agent verdict quoting the ticket → **Link as conflict** → register *Needs attention* updates | "I can ask the agent to review it. It quotes the ticket and the decision, and suggests the next step: change the ticket, or revisit the decision with its owner. I link it as a conflict, so it's tracked in the register." |
| 3:35–4:10 | **Lifecycle and memory** | Register → open the superseded decision: *Replaced by …*, history → Rovo: "Why did we choose SQS for notifications?" → answer with the source link | "Decisions change. Here an older decision was replaced, and the history shows when and why. Months later, anyone can ask why we chose SQS, and get the answer with a link to the original page." |
| 4:10–4:30 | **Value + how it's built** | One slide: Forge UI Kit · Forge SQL · Forge triggers · Rovo agent with 5 actions · permission-aware reads · optional Automation recipe | "Decision Trail is built entirely on Forge, with a Rovo agent at its core, and it only ever shows people what they're allowed to see. Fewer reversals, fewer re-debates, and new teammates who know *why*. That's Decision Trail." |

---

## 3. Recording tips

- Record each scene separately; join them in editing. Cut Rovo's "thinking" time down to about 1 second.
- Keep prompts identical between takes, so answers stay similar.
- Zoom in during editing on the warning text and the agent's quotes; judges watch on small screens.
- Captions help non-native listeners. YouTube auto-captions are fine; check the product names.
- Final check: under 5:00, Public, the link opens in a private window.
