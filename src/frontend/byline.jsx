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

const App = () => {
  const [decisions, setDecisions] = useState([]);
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

  return (
    <Box padding="space.100">
      <Stack space="space.150">
        <Heading as="h4">Decision Trail</Heading>
        {loading ? (
          <Spinner label="Loading decisions" />
        ) : (
          <Text>
            {decisions.length === 0
              ? 'No decisions captured from this page yet.'
              : `${decisions.length} decision${decisions.length === 1 ? '' : 's'} captured from this page:`}
          </Text>
        )}
        {!loading && decisions.map((d) => <DecisionRow key={d.id} decision={d} showSource={false} />)}
        <ButtonGroup>
          <Button appearance="primary" onClick={() => ask('Capture the decisions from this page.')}>
            Capture decisions
          </Button>
          <Button onClick={() => ask('Which recorded decisions relate to this page?')}>Ask Decision Trail</Button>
          <Button appearance="subtle" onClick={load}>
            Refresh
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
