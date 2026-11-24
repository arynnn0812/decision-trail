/**
 * Jira issue panel ("Decision Trail" on a work item).
 * Shows decisions linked to or captured from this work item, lets people link
 * or unlink decisions, and opens the agent.
 */
import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, ButtonGroup, Inline, Label, SectionMessage, Select, Spinner, Stack, Text,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { DecisionRow, openAgent } from './shared';

const App = () => {
  const [decisions, setDecisions] = useState([]);
  const [options, setOptions] = useState([]);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke('getIssueDecisions');
      setDecisions(result?.decisions ?? []);
      setOptions(result?.options ?? []);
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

  // Runs a link/unlink call, then reloads the list.
  const change = async (name, ref) => {
    setBusy(true);
    setError(null);
    try {
      const result = await invoke(name, { ref });
      if (!result?.ok) setError(result?.error ?? 'That did not work. Please try again.');
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Stack space="space.150">
      {loading ? (
        <Spinner label="Loading decisions" />
      ) : (
        <Text>
          {decisions.length === 0
            ? 'No decisions linked to this work item yet.'
            : `${decisions.length} decision${decisions.length === 1 ? '' : 's'} linked to this work item:`}
        </Text>
      )}
      {!loading &&
        decisions.map((d) => (
          <DecisionRow
            key={d.id}
            decision={d}
            busy={busy}
            onUnlink={d.linkType && d.linkType !== 'source' ? () => change('unlinkDecision', d.ref) : undefined}
          />
        ))}

      {!loading && options.length > 0 ? (
        <Stack space="space.050">
          <Label labelFor="decision-picker">Link a recorded decision</Label>
          <Inline space="space.100" alignBlock="center">
            <Select
              inputId="decision-picker"
              placeholder="Choose a decision"
              options={options}
              value={selected}
              onChange={(option) => setSelected(option)}
              isClearable
              isDisabled={busy}
            />
            <Button
              isDisabled={!selected || busy}
              onClick={() => selected && change('linkDecision', selected.value)}
            >
              Link
            </Button>
          </Inline>
        </Stack>
      ) : null}

      <ButtonGroup>
        <Button appearance="primary" onClick={() => ask('Which recorded decisions affect this work item?')}>
          Ask Decision Trail
        </Button>
        <Button onClick={() => ask('Capture the decisions from this work item.')}>Capture decisions</Button>
        <Button appearance="subtle" onClick={load} isDisabled={busy}>
          Refresh
        </Button>
      </ButtonGroup>
      {error ? (
        <SectionMessage appearance="error">
          <Text>{error}</Text>
        </SectionMessage>
      ) : null}
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
