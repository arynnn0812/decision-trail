/**
 * Stand-in for @forge/api. The fake user can see the Confluence pages in
 * `site.pages` and the Jira work items in `site.issues`; everything else is
 * hidden, as the real permission checks would hide it. Every request is
 * recorded in `site.calls` as [who, url], where who is 'user' or 'app'.
 */
export const site = (globalThis.__testSite ??= {
  pages: new Set(['111']),
  issues: new Set(['MOBL-1', 'MOBL-2']),
  summary: 'Payments database migration',
  calls: [],
});

export const route = (strings, ...values) =>
  strings.reduce((url, part, i) => {
    const value = values[i];
    if (value === undefined) return url + part;
    return url + part + (value instanceof URLSearchParams ? value.toString() : value);
  }, '');

const ok = (body) => ({ ok: true, status: 200, json: async () => body });

const client = (who) => ({
  async requestConfluence(request) {
    const url = String(request);
    site.calls.push([who, url]);
    if (url.includes('/wiki/api/v2/pages?') || url.includes('/wiki/api/v2/blogposts?')) {
      const ids = decodeURIComponent(new URLSearchParams(url.split('?')[1]).get('id')).split(',');
      const visible = url.includes('/pages?') ? ids.filter((id) => site.pages.has(id)) : [];
      return ok({ results: visible.map((id) => ({ id })) });
    }
    return ok({});
  },
  async requestJira(request, options) {
    const url = String(request);
    site.calls.push([who, url]);
    if (url.includes('bulkfetch')) {
      const keys = JSON.parse(options.body).issueIdsOrKeys;
      return ok({ issues: keys.filter((key) => site.issues.has(key)).map((key) => ({ key })), issueErrors: [] });
    }
    if (url.includes('mypermissions')) return ok({ permissions: { EDIT_ISSUES: { havePermission: true } } });
    if (url.includes('/issue/')) {
      return ok({
        key: url.match(/issue\/([A-Z]+-\d+)/)?.[1] ?? 'MOBL-1',
        fields: {
          summary: site.summary,
          description: null,
          labels: ['payments', 'database'],
          components: [],
          project: { key: 'MOBL' },
          status: { name: 'To Do' },
        },
      });
    }
    return ok({ baseUrl: 'https://site' });
  },
});

// Personal-data reporting: records what was reported and answers with
// `site.accountUpdates` (e.g. [{ accountId, status: 'closed' }]).
export const privacy = {
  async reportPersonalData(accounts) {
    site.reported = accounts;
    return site.accountUpdates ?? [];
  },
};

export default { asUser: () => client('user'), asApp: () => client('app') };
