/**
 * Rovo action: search-decisions (GET).
 * Finds recorded decisions for "why did we..." questions. Only decisions
 * whose source page or work item the user can open are returned.
 */
import { searchDecisions as runSearch } from '../db/decisions';
import { clean, extractTerms, PROJECT_KEY_RE } from '../lib/validate';
import { toAgentResult } from '../lib/format';
import { filterVisibleDecisions } from '../lib/visibility';

export async function searchDecisions(payload) {
  const query = clean(payload?.query, 300) ?? '';
  const projectInput = clean(payload?.projectKey, 64)?.toUpperCase();
  const projectKey = projectInput && PROJECT_KEY_RE.test(projectInput) ? projectInput : null;
  const parsedLimit = Number.parseInt(payload?.limit, 10);
  const limit = Number.isFinite(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 10) : 5;
  const terms = extractTerms(query);

  try {
    // Search wider, then keep only decisions whose source the user can open.
    const candidates = await runSearch({ terms, projectKey, limit: 50 });
    const rows = (await filterVisibleDecisions(candidates)).slice(0, limit);
    return {
      query,
      terms,
      count: rows.length,
      results: rows.map(toAgentResult),
      ...(rows.length ? {} : { note: 'No recorded decisions matched these terms.' }),
    };
  } catch (error) {
    console.error('search-decisions failed', error);
    return { error: `Search failed: ${error.message}` };
  }
}
