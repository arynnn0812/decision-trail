# Decision Trail Privacy Policy

**Effective date:** 5 December 2026
**App:** Decision Trail, a Forge app for Jira and Confluence
**Developer:** Aryan Aggarwal
**Contact:** aryanaggarwal.k90@gmail.com

This policy explains what Decision Trail stores, where, who can see it, and how long it is kept.

## 1. Where data is kept

Decision Trail runs entirely on Atlassian's Forge platform. Its data is kept in a Forge SQL database that Atlassian hosts **for your site only**. The app makes no requests to servers outside Atlassian, and it uses no analytics, advertising or tracking services. The developer has no access to your site's database.

## 2. What the app stores

| Data | Why |
|---|---|
| **Decisions** you choose to save: title, decision, reasons, alternatives considered, owner name as written on the page, decision date, tags, status | So your team can find and reuse them |
| A **reference to the source**: Confluence page ID, title and link, or Jira work item key, plus project and space keys | To show where each decision came from |
| **Links** between decisions and Jira work items, and the link type | To show which work a decision affects |
| **Possible-conflict flags**: the work item key, the decision, and the words that matched | To warn when new work may go against a decision |
| **History** of changes to a decision (captured, linked, status changed, superseded) | So the team can see how a decision changed over time |
| The **Atlassian account ID** of the person who captured, linked or changed a decision | Kept with the history record; never shown to other users and never sent anywhere else |

Decision Trail does **not** store:
- full page or work item text;
- names, email addresses or avatars from Atlassian accounts;
- anything typed into Rovo chat apart from the decisions you confirm.

Text is read from pages and work items only when you ask the app or its Rovo agent to.

## 3. Who can see it

People see a decision only if they can open the Confluence page or Jira work item it came from. If they can't, the app hides it everywhere: register, sidebar, page byline and agent answers.

## 4. AI processing

Decision Trail's agent runs inside **Atlassian Rovo**. When you ask it to capture or explain decisions, the page or work item text is processed by Rovo under Atlassian's own terms and policies. Nothing is saved until you confirm.

## 5. Account closures

As Atlassian requires, the app reports the account IDs it stores to Atlassian's personal data reporting API every week. When Atlassian reports an account as closed, the app erases that account ID from all of its records.

## 6. How long data is kept

Data stays until someone on your site removes it, or until the app is uninstalled. After uninstalling, Atlassian deletes the app's stored data according to Forge's data-retention rules.

## 7. Your choices

- Site admins can uninstall the app at any time.
- Users can mark decisions as rejected or superseded, unlink work items, and dismiss conflict warnings.
- To ask a question or request deletion of specific records, email the contact above.

## 8. Changes

If this policy changes, the new version will be published at the same address with a new effective date.
