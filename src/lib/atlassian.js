/**
 * Reads Confluence pages and Jira work items as the signed-in user
 * (asUser), so the agent only ever sees content that user can already see.
 */
import api, { route } from '@forge/api';
import { storageToText, adfToText } from './text';

/** Confluence page: title, link, body text and footer comments. */
export async function readConfluencePage(pageId, contextUrl) {
  const pageRes = await api
    .asUser()
    .requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=storage`, {
      headers: { Accept: 'application/json' },
    });
  if (!pageRes.ok) {
    throw new Error(`Confluence returned ${pageRes.status} for page ${pageId}`);
  }
  const page = await pageRes.json();

  const commentsRes = await api
    .asUser()
    .requestConfluence(
      route`/wiki/api/v2/pages/${pageId}/footer-comments?body-format=storage&limit=25`,
      { headers: { Accept: 'application/json' } }
    );
  let commentText = '';
  if (commentsRes.ok) {
    const comments = (await commentsRes.json()).results ?? [];
    commentText = comments
      .map((c) => `- ${storageToText(c?.body?.storage?.value ?? '')}`)
      .filter((line) => line.length > 2)
      .join('\n');
  }

  const base = page?._links?.base;
  const webui = page?._links?.webui;
  const body = storageToText(page?.body?.storage?.value ?? '');

  return {
    sourceType: 'confluence',
    sourceId: String(pageId),
    title: page?.title ?? `Page ${pageId}`,
    url: contextUrl ?? (base && webui ? `${base}${webui}` : null),
    spaceId: page?.spaceId ?? null,
    text: commentText ? `${body}\n\nComments:\n${commentText}` : body,
  };
}

let jiraBaseUrl = null;

/** Site URL such as https://example.atlassian.net, used to build links. */
async function getJiraBaseUrl() {
  if (jiraBaseUrl) return jiraBaseUrl;
  const res = await api.asUser().requestJira(route`/rest/api/3/serverInfo`, {
    headers: { Accept: 'application/json' },
  });
  if (res.ok) jiraBaseUrl = (await res.json()).baseUrl ?? null;
  return jiraBaseUrl;
}

/** Jira work item: summary, status, labels, description and comments. */
export async function readJiraIssue(issueKey, contextUrl) {
  const res = await api
    .asUser()
    .requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=summary,description,comment,labels,components,project,status`,
      { headers: { Accept: 'application/json' } }
    );
  if (!res.ok) {
    throw new Error(`Jira returned ${res.status} for ${issueKey}`);
  }
  const issue = await res.json();
  const f = issue.fields ?? {};
  const comments = (f.comment?.comments ?? [])
    .slice(-50)
    .map((c) => `- [${c.author?.displayName ?? 'Someone'}, ${String(c.created ?? '').slice(0, 10)}] ${adfToText(c.body).trim()}`)
    .join('\n');

  const lines = [
    `Summary: ${f.summary ?? ''}`,
    `Status: ${f.status?.name ?? 'unknown'}`,
    f.labels?.length ? `Labels: ${f.labels.join(', ')}` : null,
    f.components?.length ? `Components: ${f.components.map((c) => c.name).join(', ')}` : null,
    '',
    'Description:',
    adfToText(f.description).trim() || '(none)',
    '',
    'Comments:',
    comments || '(none)',
  ].filter((line) => line !== null);

  const base = contextUrl ? null : await getJiraBaseUrl();
  return {
    sourceType: 'jira',
    sourceId: issue.key ?? issueKey,
    title: `${issue.key ?? issueKey}: ${f.summary ?? ''}`,
    url: contextUrl ?? (base ? `${base}/browse/${issue.key ?? issueKey}` : null),
    projectKey: f.project?.key ?? issueKey.split('-')[0],
    text: lines.join('\n'),
  };
}

/**
 * Title, link and project/space of a source, read as the user. Throws if the
 * user cannot see it, so decisions can't be saved against hidden content.
 */
export async function getSourceMeta(source) {
  if (source.type === 'confluence') {
    const res = await api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages/${source.id}`, {
        headers: { Accept: 'application/json' },
      });
    if (!res.ok) throw new Error(`Confluence returned ${res.status} for page ${source.id}`);
    const page = await res.json();
    const base = page?._links?.base;
    const webui = page?._links?.webui;
    return {
      title: page?.title ?? `Page ${source.id}`,
      url: source.url ?? (base && webui ? `${base}${webui}` : null),
      spaceKey: source.spaceKey ?? null,
      projectKey: null,
    };
  }

  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${source.id}?fields=summary,project`, {
      headers: { Accept: 'application/json' },
    });
  if (!res.ok) throw new Error(`Jira returned ${res.status} for ${source.id}`);
  const issue = await res.json();
  const key = issue.key ?? source.id;
  const base = source.url ? null : await getJiraBaseUrl();
  return {
    title: `${key}: ${issue.fields?.summary ?? ''}`,
    url: source.url ?? (base ? `${base}/browse/${key}` : null),
    spaceKey: null,
    projectKey: issue.fields?.project?.key ?? key.split('-')[0],
  };
}

/**
 * A work item's summary, labels, components and a short description, used to
 * find decisions that may relate to it.
 * asApp: read as the app, for Jira event triggers where there is no user.
 * The result is then only used to store drift flags, never shown directly.
 */
export async function readIssueSummary(issueKey, { asApp = false } = {}) {
  const client = asApp ? api.asApp() : api.asUser();
  const res = await client.requestJira(
    route`/rest/api/3/issue/${issueKey}?fields=summary,description,labels,components,project,status`,
    { headers: { Accept: 'application/json' } }
  );
  if (!res.ok) throw new Error(`Jira returned ${res.status} for ${issueKey}`);
  const issue = await res.json();
  const f = issue.fields ?? {};
  const key = issue.key ?? issueKey;
  const base = asApp ? null : await getJiraBaseUrl();
  return {
    key,
    summary: f.summary ?? '',
    status: f.status?.name ?? null,
    labels: f.labels ?? [],
    components: (f.components ?? []).map((c) => c.name),
    projectKey: f.project?.key ?? key.split('-')[0],
    description: adfToText(f.description).trim().slice(0, 1500),
    url: base ? `${base}/browse/${key}` : null,
  };
}

/**
 * True if the user may edit the work item, which we require before changing
 * what decisions it is linked to. If the permission check itself is not
 * available, falls back to "can see the work item".
 */
export async function canEditIssue(issueKey) {
  try {
    const res = await api
      .asUser()
      .requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=EDIT_ISSUES`, {
        headers: { Accept: 'application/json' },
      });
    if (!res.ok) {
      // Fail closed: if Jira can't confirm edit rights, the change is refused.
      console.warn(`mypermissions returned ${res.status}; treating as no edit permission`);
      return false;
    }
    const body = await res.json();
    return Boolean(body?.permissions?.EDIT_ISSUES?.havePermission);
  } catch (error) {
    console.warn('mypermissions failed; treating as no edit permission', error.message);
    return false;
  }
}

/**
 * True if the user can edit the Confluence page. Uses the page's permitted
 * operations (scope read:page:confluence, which the app already has).
 * Fails closed.
 */
export async function canEditPage(pageId) {
  try {
    const res = await api
      .asUser()
      .requestConfluence(route`/wiki/api/v2/pages/${pageId}/operations`, {
        headers: { Accept: 'application/json' },
      });
    if (!res.ok) {
      console.warn(`page operations returned ${res.status}; treating as no edit permission`);
      return false;
    }
    const body = await res.json();
    return (body?.operations ?? []).some((op) => op?.operation === 'update');
  } catch (error) {
    console.warn('page operations failed; treating as no edit permission', error.message);
    return false;
  }
}

/** True if the user can edit the page or work item a decision came from. */
export async function canEditSource(sourceType, sourceId) {
  if (!sourceId) return false;
  if (sourceType === 'confluence') return canEditPage(String(sourceId));
  if (sourceType === 'jira') return canEditIssue(String(sourceId).toUpperCase());
  return false;
}

/** True if the user can see the work item (used before linking to it). */
export async function canSeeIssue(issueKey) {
  const res = await api
    .asUser()
    .requestJira(route`/rest/api/3/issue/${issueKey}?fields=summary`, {
      headers: { Accept: 'application/json' },
    });
  return res.ok;
}
