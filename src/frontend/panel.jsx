/**
 * "Decision Trail" in the right-hand sidebar of every Jira work item.
 * Shows warnings when this work item may go against (or relate to) a decision, the
 * decisions linked to or captured from it, lets people link or unlink
 * decisions, and opens the agent.
 */
import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Button, Inline, Label, SectionMessage, Select, Spinner, Stack, Strong, Text,
  useProductContext,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { DecisionRow, openAgent } from './shared';

/** One line explaining why a drift flag was raised. */
function driftReason(flag) {
  if (flag.kind === 'conflict') {
    return `This work item mentions ${flag.rejected.join(', ')}, which this decision chose against.`;
  }
  return `It shares these topics with the decision: ${flag.topic.join(', ')}.`;
}

const DriftWarning = ({ flag, issueKey, busy, onLink, onDismiss, onReview }) => (
  <SectionMessage
    appearance={flag.kind === 'conflict' ? 'warning' : 'information'}
    title={flag.kind === 'conflict' ? `May go against ${flag.ref}` : `May relate to ${flag.ref}`}
  >
    <Stack space="space.100">
      <Text>
        <Strong>{flag.ref}</Strong> {flag.title}
      </Text>
      <Text>{driftReason(flag)}</Text>
      <Inline space="space.100" rowSpace="space.100" shouldWrap>
        <Button spacing="compact" appearance="primary" isDisabled={busy} onClick={() => onReview(flag)}>
          Review with Decision Trail
        </Button>
        <Button spacing="compact" isDisabled={busy} onClick={() => onLink(flag)}>
          {flag.kind === 'conflict' ? 'Link as conflict' : 'Link'}
        </Button>
        <Button spacing="compact" appearance="subtle" isDisabled={busy} onClick={() => onDismiss(flag)}>
          Dismiss
        </Button>
      </Inline>
    </Stack>
  </SectionMessage>
);

const App = () => {
  const context = useProductContext();
  const issueKey = context?.extension?.issue?.key ?? 'this work item';
  const [decisions, setDecisions] = useState([]);
  const [options, setOptions] = useState([]);
  const [drift, setDrift] = useState([]);
  const [hiddenCount, setHiddenCount] = useState(0);
  const [selected, setSelected] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke('getIssueDecisions');
      setDecisions(result?.decisions ?? []);
      setOptions(result?.options ?? []);
      setDrift(result?.drift ?? []);
      setHiddenCount(result?.hiddenCount ?? 0);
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

  // Runs a backend change, then reloads the panel.
  const change = async (name, payload, doneMessage) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await invoke(name, payload);
      if (!result?.ok) setError(result?.error ?? 'That did not work. Please try again.');
      else if (doneMessage) setNotice(typeof doneMessage === 'function' ? doneMessage(result) : doneMessage);
      setSelected(null);
      await load();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const checkDrift = () =>
    change('checkDrift', {}, (result) =>
      result.count
        ? `Found ${result.count} decision${result.count === 1 ? '' : 's'} to review. See the warning${result.count === 1 ? '' : 's'} above.`
        : 'Nothing in this work item goes against an accepted decision.'
    );

  return (
    <Stack space="space.150">
      {!loading &&
        drift.map((flag) => (
          <DriftWarning
            key={flag.ref}
            flag={flag}
            issueKey={issueKey}
            busy={busy}
            onReview={(f) =>
              ask(
                `Does ${issueKey} go against decision ${f.ref}? Check the work item and the decision, then tell me.`
              )
            }
            onLink={(f) =>
              change('linkDrift', { ref: f.ref, linkType: f.kind === 'conflict' ? 'conflicts' : 'affects' }, `Linked ${f.ref}.`)
            }
            onDismiss={(f) => change('dismissDrift', { ref: f.ref }, `Dismissed the warning for ${f.ref}.`)}
          />
        ))}

      {loading ? (
        <Spinner label="Loading decisions" />
      ) : (
        <Text>
          {decisions.length > 0
            ? `${decisions.length} decision${decisions.length === 1 ? '' : 's'} linked to this work item:`
            : drift.length > 0
              ? 'No decisions linked to this work item yet.'
              : "No decisions linked to this work item yet. Decision Trail checks new and edited work items against your team's accepted decisions, and warns you here if one may be at odds."}
        </Text>
      )}
      {!loading &&
        decisions.map((d) => (
          <DecisionRow
            key={d.id}
            decision={d}
            busy={busy}
            onUnlink={d.linkType && d.linkType !== 'source' ? () => change('unlinkDecision', { ref: d.ref }) : undefined}
          />
        ))}
      {!loading && hiddenCount > 0 ? (
        <Text>
          {`${hiddenCount} more linked decision${hiddenCount === 1 ? ' comes' : 's come'} from pages or work items you can't open.`}
        </Text>
      ) : null}

      {!loading && options.length > 0 ? (
        <Stack space="space.050">
          <Label labelFor="decision-picker">Link a recorded decision</Label>
          <Select
            inputId="decision-picker"
            placeholder="Choose a decision"
            options={options}
            value={selected}
            onChange={(option) => setSelected(option)}
            isClearable
            isDisabled={busy}
          />
          <Inline>
            <Button
              isDisabled={!selected || busy}
              onClick={() => selected && change('linkDecision', { ref: selected.value })}
            >
              Link
            </Button>
          </Inline>
        </Stack>
      ) : null}

      <Inline space="space.100" rowSpace="space.100" shouldWrap>
        <Button appearance="primary" onClick={() => ask('Which recorded decisions affect this work item?')}>
          Ask Decision Trail
        </Button>
        <Button onClick={() => ask('Capture the decisions from this work item.')}>Capture decisions</Button>
        <Button onClick={checkDrift} isDisabled={busy}>
          Check against decisions
        </Button>
        <Button appearance="subtle" onClick={load} isDisabled={busy}>
          Refresh
        </Button>
      </Inline>
      {notice ? (
        <SectionMessage appearance="success">
          <Text>{notice}</Text>
        </SectionMessage>
      ) : null}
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
