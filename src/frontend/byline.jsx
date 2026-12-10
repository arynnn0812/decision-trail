/**
 * Confluence byline item ("Decisions" under the page title).
 * Shows the decisions captured from this page and opens the agent.
 */
import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, ButtonGroup, Heading, SectionMessage, Spinner, Stack, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { DecisionRow, openAgent } from './shared';

/** "2 current decisions and 1 superseded", from the statuses of the listed decisions. */
function pageSummary(decisions) {
  const current = decisions.filter((d) => d.status === 'accepted' || d.status === 'proposed').length;
  const superseded = decisions.filter((d) => d.status === 'superseded').length;
  const rejected = decisions.filter((d) => d.status === 'rejected').length;
  const parts = [];
  if (current) parts.push(`${current} current decision${current === 1 ? '' : 's'}`);
  if (superseded) parts.push(`${superseded} superseded`);
  if (rejected) parts.push(`${rejected} rejected`);
  if (!parts.length) parts.push(`${decisions.length} decision${decisions.length === 1 ? '' : 's'}`);
  const text = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `${text}, captured from this page:`;
}

const App = () => {
  const [decisions, setDecisions] = useState([]);
  // `loaded` stays false until the first load finishes. Until then only a spinner shows,
  // so the buttons appear once, in their final place, and can't move under a click.
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke('getPageDecisions');
      setDecisions(result?.decisions ?? []);
    } catch (e) {
      setError(`Couldn't load decisions: ${e.message}`);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const ask = async (prompt) => {
    setError(null);
    try {
      await openAgent(prompt);
    } catch (e) {
      setError(e.message);
    }
  };

  if (!loaded) {
    return (
      <Box padding="space.100">
        <Stack space="space.150">
          <Heading as="h4">Decision Trail</Heading>
          <Spinner label="Loading decisions" />
        </Stack>
      </Box>
    );
  }

  return (
    <Box padding="space.100">
      <Stack space="space.150">
        <Heading as="h4">Decision Trail</Heading>
        <Text>
          {decisions.length === 0
            ? 'No decisions captured from this page yet. Click Capture decisions and Decision Trail will find them for you. Nothing is saved until you confirm.'
            : pageSummary(decisions)}
        </Text>
        {decisions.map((d) => <DecisionRow key={d.id} decision={d} showSource={false} />)}
        <ButtonGroup>
          <Button appearance="primary" onClick={() => ask('Capture the decisions from this page.')}>
            Capture decisions
          </Button>
          <Button onClick={() => ask('Which recorded decisions relate to this page?')}>Ask Decision Trail</Button>
          <Button appearance="subtle" onClick={load} isDisabled={loading}>
            {loading ? 'Refreshing…' : 'Refresh'}
          </Button>
        </ButtonGroup>
        {error ? (
          <SectionMessage appearance="error">
            <Text>{error}</Text>
          </SectionMessage>
        ) : null}
      </Stack>
    </Box>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
