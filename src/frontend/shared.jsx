/**
 * Pieces shared by the Confluence byline and the Jira issue panel.
 */
import React from 'react';
import { Button, Inline, Link, Lozenge, Stack, Strong, Text } from '@forge/react';
import { rovo } from '@forge/bridge';

// Must match the rovo:agent key and name in manifest.yml.
const AGENT = { type: 'forge', agentKey: 'decision-trail-agent', agentName: 'Decision Trail' };

const STATUS_APPEARANCE = {
  accepted: 'success',
  proposed: 'inprogress',
  rejected: 'removed',
  superseded: 'default',
};

const LINK_LABEL = {
  source: 'captured here',
  affects: 'affects',
  implements: 'implements',
  conflicts: 'conflicts',
};

/** Opens Rovo chat with the Decision Trail agent and a starting prompt. */
export async function openAgent(prompt) {
  const enabled = await rovo.isEnabled();
  if (!enabled) {
    throw new Error('Rovo is not turned on for this site, so the agent cannot open.');
  }
  await rovo.open({ ...AGENT, prompt });
}

/**
 * One decision as a compact row: status, reference, title, then details.
 * - showSource: show the link to where it was captured (hidden on that page itself)
 * - onUnlink: when given, shows an Unlink button
 */
export const DecisionRow = ({ decision, showSource = true, onUnlink, busy = false }) => {
  const details = [];
  if (decision.linkType && decision.linkType !== 'source') details.push(LINK_LABEL[decision.linkType]);
  if (decision.decidedOn) details.push(`decided ${decision.decidedOn}`);

  return (
    <Stack space="space.050">
      <Inline space="space.100" alignBlock="center" spread="space-between">
        <Inline space="space.100" alignBlock="center">
          <Lozenge appearance={STATUS_APPEARANCE[decision.status] ?? 'default'}>{decision.status}</Lozenge>
          <Text>
            <Strong>{decision.ref}</Strong> {decision.title}
          </Text>
        </Inline>
        {onUnlink ? (
          <Button appearance="subtle" spacing="compact" isDisabled={busy} onClick={() => onUnlink(decision)}>
            Unlink
          </Button>
        ) : null}
      </Inline>
      {(showSource && decision.sourceUrl) || details.length ? (
        <Text>
          {showSource && decision.sourceUrl ? (
            <Link href={decision.sourceUrl} openNewTab>
              {decision.sourceTitle ?? 'Source'}
            </Link>
          ) : null}
          {showSource && decision.sourceUrl && details.length ? ' · ' : ''}
          {details.join(' · ')}
        </Text>
      ) : null}
    </Stack>
  );
};
