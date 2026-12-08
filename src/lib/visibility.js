/**
 * Permission filter: a person only sees a decision if they can see the
 * Confluence page or Jira work item it was captured from, and only sees
 * work items (links, drift flags) they can open in Jira.
 *
 * Checks are made as the user, in batches:
 * - Confluence: GET /wiki/api/v2/pages?id=... (then blog posts for ids not
 *   found), which returns only content the user may view
 * - Jira: POST /rest/api/3/issue/bulkfetch, which returns only work items
 *   the user may view
 * Anything that cannot be checked is treated as hidden (fail closed).
 */
import api, { route } from '@forge/api';
import { ISSUE_KEY_RE, PAGE_ID_RE } from './validate';

const PAGE_BATCH = 250;
const ISSUE_BATCH = 100;

function chunks(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** Confluence content ids (pages, then blog posts) the user can view. */
async function visibleContentIds(ids) {
  const visible = new Set();
  let missing = [...new Set(ids)].filter((id) => PAGE_ID_RE.test(id));
  for (const kind of ['pages', 'blogposts']) {
    if (!missing.length) break;
    for (const chunk of chunks(missing, PAGE_BATCH)) {
      try {
        const params = new URLSearchParams({ id: chunk.join(','), limit: String(PAGE_BATCH) });
        const path =
          kind === 'pages' ? route`/wiki/api/v2/pages?${params}` : route`/wiki/api/v2/blogposts?${params}`;
        const res = await api.asUser().requestConfluence(path, { headers: { Accept: 'application/json' } });
        if (!res.ok) {
          console.warn(`visibility: ${kind} check returned ${res.status}`);
          continue;
        }
        const body = await res.json();
        for (const item of body.results ?? []) visible.add(String(item.id));
      } catch (error) {
        console.warn(`visibility: ${kind} check failed`, error.message);
      }
    }
    missing = missing.filter((id) => !visible.has(id));
  }
  return visible;
}

/** Jira work item keys the user can view. */
/** Work items the user can see, with their summary (title). */
async function visibleIssueKeys(keys) {
  const visible = new Map();
  const unique = [...new Set(keys.map((k) => String(k).toUpperCase()))].filter((k) => ISSUE_KEY_RE.test(k));
  for (const chunk of chunks(unique, ISSUE_BATCH)) {
    try {
      const res = await api.asUser().requestJira(route`/rest/api/3/issue/bulkfetch`, {
        method: 'POST',
        headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
        body: JSON.stringify({ issueIdsOrKeys: chunk, fields: ['summary'] }),
      });
      if (!res.ok) {
        console.warn(`visibility: bulkfetch returned ${res.status}`);
        continue;
      }
      const body = await res.json();
      for (const issue of body.issues ?? []) visible.set(String(issue.key).toUpperCase(), issue.fields?.summary ?? null);
    } catch (error) {
      console.warn('visibility: bulkfetch failed', error.message);
    }
  }
  return visible;
}

/**
 * One access check for a whole screen. Pass every source and work item key
 * the screen may show; ask the returned object what may be shown.
 * sources: [{ type: 'confluence' | 'jira', id }]
 */
export async function checkAccess({ sources = [], issueKeys = [] } = {}) {
  const pageIds = sources.filter((s) => s?.type === 'confluence').map((s) => String(s.id));
  const keys = [
    ...issueKeys,
    ...sources.filter((s) => s?.type === 'jira').map((s) => String(s.id)),
  ];
  const [pages, issues] = await Promise.all([
    pageIds.length ? visibleContentIds(pageIds) : new Set(),
    keys.length ? visibleIssueKeys(keys) : new Map(),
  ]);

  const canSeeIssue = (key) => issues.has(String(key ?? '').toUpperCase());
  const canSeeSource = (type, id) =>
    type === 'confluence' ? pages.has(String(id)) : type === 'jira' ? canSeeIssue(id) : false;
  return {
    canSeeIssue,
    canSeeSource,
    /** The work item's summary, if the user can see it (null otherwise). */
    issueSummary: (key) => issues.get(String(key ?? '').toUpperCase()) ?? null,
    /** A decision row (source_type/source_id) or card (sourceType/sourceId). */
    canSeeDecision: (row) => canSeeSource(row?.source_type ?? row?.sourceType, row?.source_id ?? row?.sourceId),
  };
}

/** Sources of decision rows, for checkAccess. */
export function sourcesOf(rows) {
  return rows.map((r) => ({ type: r.source_type ?? r.sourceType, id: r.source_id ?? r.sourceId }));
}

/** Shortcut: keep only the decision rows the user may see. */
export async function filterVisibleDecisions(rows) {
  if (!rows.length) return rows;
  const access = await checkAccess({ sources: sourcesOf(rows) });
  return rows.filter(access.canSeeDecision);
}
