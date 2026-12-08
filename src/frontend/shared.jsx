/**
 * Pieces shared by the Confluence byline, the Jira issue panel and the
 * Decision Register page.
 */
import React from 'react';
import { Button, Inline, Link, Lozenge, Stack, Strong, Text } from '@forge/react';
import { rovo } from '@forge/bridge';

// Must match the rovo:agent key and name in manifest.yml.
const AGENT = { type: 'forge', agentKey: 'decision-trail-agent', agentName: 'Decision Trail' };

export const STATUS_APPEARANCE = {
  accepted: 'success',
  proposed: 'inprogress',
  rejected: 'removed',
  superseded: 'default',
};

export const LINK_LABEL = {
  source: 'captured here',
  affects: 'affects',
  implements: 'implements',
  conflicts: 'conflicts',
};

/** Opens Rovo chat with the Decision Trail agent and a starting prompt. */
/** One line explaining why a work item was flagged against a decision. */
export function driftReason(flag) {
  if (flag.kind === 'conflict') {
    return `This work item mentions ${flag.rejected.join(', ')}, which this decision chose against.`;
  }
  return `It shares these topics with the decision: ${flag.topic.join(', ')}.`;
}

export async function openAgent(prompt) {
  const enabled = await rovo.isEnabled();
  if (!enabled) {
    throw new Error('Rovo is not turned on for this site, so the agent cannot open.');
  }
  await rovo.open({ ...AGENT, prompt });
}

/** Status label that never gets cut off. */
export const StatusLozenge = ({ status }) => (
  <Lozenge appearance={STATUS_APPEARANCE[status] ?? 'default'} maxWidth={120}>
    {status}
  </Lozenge>
);

/**
 * One decision as a compact block: status and reference on the first line,
 * the title on its own line (so narrow panels never squeeze the status),
 * then details.
 * - showSource: show the link to where it was captured (hidden on that page itself)
 * - onUnlink: when given, shows an Unlink button
 */
export const DecisionRow = ({ decision, showSource = true, onUnlink, busy = false }) => {
  const details = [];
  if (decision.linkType && decision.linkType !== 'source') details.push(LINK_LABEL[decision.linkType]);
  if (decision.supersededBy) details.push(`replaced by ${decision.supersededBy}`);
  if (decision.decidedOn) details.push(`decided ${decision.decidedOn}`);
  const hasSource = showSource && decision.sourceUrl;

  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Inline space="space.100" alignBlock="center">
          <StatusLozenge status={decision.status} />
          <Strong>{decision.ref}</Strong>
        </Inline>
        {onUnlink ? (
          <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => onUnlink(decision)}>
            Unlink
          </Button>
        ) : null}
      </Inline>
      <Text>{decision.title}</Text>
      {hasSource || details.length ? (
        <Text>
          {hasSource ? (
            <Link href={decision.sourceUrl} openNewTab>
              {decision.sourceTitle ?? 'Source'}
            </Link>
          ) : null}
          {hasSource && details.length ? ' · ' : ''}
          {details.join(' · ')}
        </Text>
      ) : null}
    </Stack>
  );
};
