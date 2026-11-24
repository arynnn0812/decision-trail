/**
 * Helpers for the deterministic context Rovo passes to actions in
 * payload.context (cloudId, moduleKey and a jira or confluence object).
 */

/** Which page or work item the user is looking at, or null. */
export function getSourceFromContext(payload) {
  const ctx = payload?.context;
  if (ctx?.confluence?.contentId) {
    return {
      type: 'confluence',
      id: String(ctx.confluence.contentId),
      spaceKey: ctx.confluence.spaceKey ?? null,
      url: ctx.confluence.url ?? null,
    };
  }
  if (ctx?.jira?.issueKey) {
    return {
      type: 'jira',
      id: String(ctx.jira.issueKey).toUpperCase(),
      projectKey: ctx.jira.projectKey ?? null,
      url: ctx.jira.url ?? null,
    };
  }
  return null;
}

/**
 * The calling user's account ID. Atlassian's docs say it is in the context
 * but don't show exactly where, so we check the likely places. The day-1
 * test logs which one is filled.
 */
export function getAccountId(payload, context) {
  return (
    payload?.context?.accountId ??
    context?.principal?.accountId ??
    context?.accountId ??
    null
  );
}

/** A short, safe summary of the context for logs (no page text). */
export function describeContext(payload, context) {
  return JSON.stringify({
    payloadContextKeys: Object.keys(payload?.context ?? {}),
    confluence: payload?.context?.confluence ?? null,
    jira: payload?.context?.jira ?? null,
    hasPayloadAccountId: Boolean(payload?.context?.accountId),
    hasPrincipalAccountId: Boolean(context?.principal?.accountId),
  });
}
