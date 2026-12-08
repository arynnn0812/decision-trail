# Tests

Run them with:

```
npm test
```

No extra packages are needed. The tests use Node's built-in test runner (Node 22 or newer).

## How they work

- `helpers/loader.mjs` lets Node load the app's backend code from `src/` directly:
  - It treats the files as ES modules.
  - It resolves extensionless imports the way the Forge bundler does.
  - It swaps `@forge/sql`, `@forge/api` and `@forge/resolver` for small in-memory fakes in `mocks/`.
- **The fakes don't talk to Atlassian.** Each test tells the fake database what to return for the queries it cares about. The fake user can open Confluence page `111` and work items `MOBL-1` and `MOBL-2`; everything else counts as hidden.

| File | What it checks |
|---|---|
| `logic.test.mjs` | Conflict and related detection, using the real MOBL work item titles; duplicate detection |
| `capture-and-register.test.mjs` | Duplicates are not saved twice; register counts and search; decision detail; supersede and duplicate history; invalid status |
| `conflict-checks.test.mjs` | Jira events create warnings (read as the app); status-only edits are ignored; sidebar and agent see the warning; dismissed warnings stay dismissed; sidebar header labels |
| `edit-rights.test.mjs` | Changing or superseding a decision needs edit rights on its source page or work item, not just view rights; restoring a superseded decision needs an explicit confirmation; the check refuses if Jira can't confirm permissions |
| `privacy.test.mjs` | The weekly personal-data report: every stored account ID reported once with its latest time (never "unknown"); closed accounts erased from all three tables; no call when nothing is stored; failures retried next week |
| `permissions.test.mjs` | Only decisions from pages and work items you can open are listed, counted, searched, shown, changed or linked; the app fails closed if the access check errors |

These tests check the app's own logic. They don't replace the live checks on an Atlassian site, which are listed in `docs/TESTING_AND_BUG_REPORT.md`.
