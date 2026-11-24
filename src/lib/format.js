/**
 * The shape of a decision as the Rovo agent sees it in action results.
 */
export function toAgentResult(row) {
  return {
    ref: row.ref,
    title: row.title,
    decision: row.decision,
    rationale: row.rationale,
    alternatives: row.alternatives,
    status: row.status,
    decidedOn: row.decided_on,
    owner: row.owner_name,
    tags: row.tags,
    source: {
      type: row.source_type,
      id: row.source_id,
      title: row.source_title,
      url: row.source_url,
    },
    supersededBy: row.superseded_by,
    ...(row.link_type ? { linkType: row.link_type } : {}),
  };
}
