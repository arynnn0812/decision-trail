/**
 * Decision Register: a full-page list of every recorded decision, shown in
 * Jira (Apps menu) and Confluence (Apps in the navigation). People can filter
 * and search, open a decision to see its details, links and history, and
 * change its status: accept, reject, supersede or mark as a duplicate.
 */
import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, {
  Box, Button, ButtonGroup, DynamicTable, EmptyState, Heading, Inline, Label, Link, Lozenge, Modal, ModalBody,
  ModalFooter, ModalTransition, SectionMessage, Select, Spinner, Stack, Strong, Tab, TabList, TabPanel, Tabs, Text,
  Textfield, xcss,
} from '@forge/react';
import { invoke } from '@forge/bridge';
import { LINK_LABEL, StatusLozenge, driftReason, openAgent } from './shared';

const FILTERS = [
  { label: 'Current (accepted and proposed)', value: 'current' },
  { label: 'Accepted', value: 'accepted' },
  { label: 'Proposed', value: 'proposed' },
  { label: 'Superseded', value: 'superseded' },
  { label: 'Rejected', value: 'rejected' },
  { label: 'All decisions', value: 'all' },
];

const EVENT_LABEL = {
  captured: 'Captured',
  linked: 'Linked to',
  unlinked: 'Unlinked from',
  status: 'Status set to',
  superseded: 'Marked as',
  duplicate: 'Marked as',
  'drift-dismissed': 'Warning dismissed on',
};

/** "2026-11-24 10:15:00" or ISO -> "2026-11-24 10:15 UTC". */
function formatTime(value) {
  if (!value) return '';
  return `${String(value).replace('T', ' ').slice(0, 16)} UTC`;
}

const HEAD = {
  cells: [
    { key: 'ref', content: 'Ref', isSortable: true, width: 10 },
    { key: 'title', content: 'Decision', isSortable: true, width: 30 },
    { key: 'status', content: 'Status', isSortable: true, width: 10 },
    { key: 'decided', content: 'Decided', isSortable: true, width: 9 },
    { key: 'source', content: 'Source', width: 19 },
    { key: 'links', content: 'Work items', isSortable: true, width: 7 },
    { key: 'drift', content: 'Flagged work', isSortable: true, width: 9 },
    { key: 'open', content: '', width: 6 },
  ],
};

/** A labelled block of text in the detail view; hidden when empty. */
const Field = ({ label, children }) =>
  children ? (
    <Stack space="space.050">
      <Heading size="xsmall">{label}</Heading>
      <Text>{children}</Text>
    </Stack>
  ) : null;

// ---------------------------------------------------------------------------
// Detail view
// ---------------------------------------------------------------------------

const DecisionDetail = ({ refValue, onClose, onChanged, onOpen }) => {
  const [detail, setDetail] = useState(null);
  const [replacement, setReplacement] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  // Restoring a superseded decision removes its "replaced by" link, so it needs a second click.
  const [confirmRestore, setConfirmRestore] = useState(false);

  // Opening another decision from this one starts with a clean slate.
  useEffect(() => {
    setConfirmRestore(false);
    setReplacement(null);
    setNotice(null);
  }, [refValue]);

  const load = useCallback(async () => {
    setError(null);
    try {
      const result = await invoke('getDecision', { ref: refValue });
      if (!result?.ok) setError(result?.error ?? 'Could not load this decision.');
      else setDetail(result);
    } catch (e) {
      setError(`Could not load this decision: ${e.message}`);
    }
  }, [refValue]);

  useEffect(() => {
    load();
  }, [load]);

  // Runs a status change, then reloads the detail and the register.
  const change = async (name, payload, doneMessage) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const result = await invoke(name, { ref: refValue, ...payload });
      if (!result?.ok) {
        setError(result?.error ?? 'That did not work. Please try again.');
      } else {
        setNotice(doneMessage);
        setReplacement(null);
        setConfirmRestore(false);
        await load();
        onChanged();
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const d = detail?.decision;
  const title = d ? `${d.ref} · ${d.title}` : refValue;

  return (
    <Modal onClose={onClose} width="large" title={title}>
      <ModalBody>
        {!detail && !error ? <Spinner label="Loading decision" /> : null}
        {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
        {notice ? <SectionMessage appearance="success"><Text>{notice}</Text></SectionMessage> : null}
        {d ? (
          <Stack space="space.200">
            <Inline space="space.100" alignBlock="center">
              <StatusLozenge status={d.status} />
              {d.supersededBy ? (
                <Inline space="space.050" alignBlock="center">
                  <Text>Replaced by</Text>
                  <Button spacing="compact" appearance="link" onClick={() => onOpen(d.supersededBy)}>
                    {d.supersededBy}
                  </Button>
                </Inline>
              ) : null}
            </Inline>

            <Field label="Decision">{d.decision}</Field>
            <Field label="Why">{d.rationale}</Field>
            <Field label="Alternatives considered">{d.alternatives}</Field>
            <Field label="Owner">{d.owner}</Field>
            <Field label="Decided on">{d.decidedOn}</Field>
            <Field label="Tags">{d.tags}</Field>

            {d.sourceUrl ? (
              <Stack space="space.050">
                <Heading size="xsmall">Source</Heading>
                <Text>
                  <Link href={d.sourceUrl} openNewTab>{d.sourceTitle ?? 'Open source'}</Link>
                </Text>
              </Stack>
            ) : null}

            <Stack space="space.050">
              <Heading size="xsmall">Work items</Heading>
              {detail.links.length === 0 ? <Text>Not linked to any work item.</Text> : null}
              {detail.links.map((l) => (
                <Text key={`${l.issueKey}-${l.linkType}`}>
                  {l.url ? <Link href={l.url} openNewTab>{l.issueKey}</Link> : l.issueKey}
                  {` · ${LINK_LABEL[l.linkType] ?? l.linkType}`}
                </Text>
              ))}
              {detail.hiddenLinks > 0 ? (
                <Text>{`${detail.hiddenLinks} more you don't have access to.`}</Text>
              ) : null}
            </Stack>

            {detail.drift.length ? (
              <Stack space="space.050">
                <Heading size="xsmall">Flagged work items</Heading>
                {detail.drift.map((f) => (
                  <Text key={f.issueKey}>
                    {f.url ? <Link href={f.url} openNewTab>{f.issueKey}</Link> : f.issueKey}
                    {f.kind === 'conflict'
                      ? ` · may go against it: mentions ${f.rejected.join(', ')}, which this decision chose against`
                      : ` · may relate to it: shares ${f.topic.join(', ')}`}
                  </Text>
                ))}
              </Stack>
            ) : null}

            {detail.replaces.length ? (
              <Field label="Replaces">
                {detail.replaces.map((r) => (
                  <Inline key={r.ref} space="space.050" alignBlock="center">
                    <Button spacing="compact" appearance="link" onClick={() => onOpen(r.ref)}>
                      {r.ref}
                    </Button>
                    <Text>{r.title}</Text>
                  </Inline>
                ))}
              </Field>
            ) : null}

            <Stack space="space.050">
              <Heading size="xsmall">History</Heading>
              {detail.events.length === 0 ? <Text>No history recorded yet.</Text> : null}
              {detail.events.map((e, i) => (
                <Text key={`${e.at}-${i}`}>
                  {`${formatTime(e.at)} · ${EVENT_LABEL[e.event] ?? e.event}${e.detail ? ` ${e.detail}` : ''}`}
                </Text>
              ))}
            </Stack>

            {d.status === 'superseded' ? (
              <Stack space="space.100">
                <Heading size="xsmall">Change this decision</Heading>
                {confirmRestore ? (
                  <SectionMessage appearance="warning" title={`Restore ${d.ref}?`}>
                    <Stack space="space.100">
                      <Text>
                        {`${d.ref} was replaced by ${d.supersededBy ?? 'another decision'}. Restoring it makes it current again and removes that link.`}
                      </Text>
                      <Inline space="space.100" shouldWrap>
                        <Button
                          appearance="warning"
                          isDisabled={busy}
                          onClick={() =>
                            change(
                              'setDecisionStatus',
                              { status: 'accepted', confirmRestore: true },
                              `${d.ref} is accepted again.`
                            )
                          }
                        >
                          Yes, restore as accepted
                        </Button>
                        <Button appearance="subtle" isDisabled={busy} onClick={() => setConfirmRestore(false)}>
                          Cancel
                        </Button>
                      </Inline>
                    </Stack>
                  </SectionMessage>
                ) : (
                  <Inline>
                    <Button isDisabled={busy} onClick={() => setConfirmRestore(true)}>
                      Restore as accepted…
                    </Button>
                  </Inline>
                )}
              </Stack>
            ) : (
              <Stack space="space.200">
                <Stack space="space.100">
                  <Heading size="xsmall">Change status</Heading>
                  <ButtonGroup label="Change status">
                    <Button
                      isDisabled={busy || d.status === 'accepted'}
                      onClick={() => change('setDecisionStatus', { status: 'accepted' }, `${d.ref} is now accepted.`)}
                    >
                      Mark accepted
                    </Button>
                    <Button
                      isDisabled={busy || d.status === 'proposed'}
                      onClick={() => change('setDecisionStatus', { status: 'proposed' }, `${d.ref} is now proposed.`)}
                    >
                      Mark proposed
                    </Button>
                    <Button
                      isDisabled={busy || d.status === 'rejected'}
                      onClick={() => change('setDecisionStatus', { status: 'rejected' }, `${d.ref} is now rejected.`)}
                    >
                      Reject
                    </Button>
                  </ButtonGroup>
                </Stack>

                <Stack space="space.100">
                  <Label labelFor="replacement-picker">Replaced by, or duplicate of</Label>
                  <Select
                    inputId="replacement-picker"
                    options={detail.candidates}
                    value={replacement}
                    onChange={(option) => setReplacement(option)}
                    placeholder={detail.candidates.length ? 'Choose a current decision' : 'No other current decisions'}
                    isDisabled={busy || detail.candidates.length === 0}
                    isClearable
                  />
                  <ButtonGroup label="Replace this decision">
                    <Button
                      isDisabled={busy || !replacement}
                      onClick={() =>
                        change(
                          'supersedeDecision',
                          { byRef: replacement?.value, reason: 'superseded' },
                          `${d.ref} is now superseded by ${replacement?.value}.`
                        )
                      }
                    >
                      Superseded by selected
                    </Button>
                    <Button
                      isDisabled={busy || !replacement}
                      onClick={() =>
                        change(
                          'supersedeDecision',
                          { byRef: replacement?.value, reason: 'duplicate' },
                          `${d.ref} is now marked as a duplicate of ${replacement?.value}.`
                        )
                      }
                    >
                      Duplicate of selected
                    </Button>
                  </ButtonGroup>
                </Stack>
              </Stack>
            )}
          </Stack>
        ) : null}
      </ModalBody>
      <ModalFooter>
        <Button appearance="primary" onClick={onClose}>
          Close
        </Button>
      </ModalFooter>
    </Modal>
  );
};

// ---------------------------------------------------------------------------
// Register page
// ---------------------------------------------------------------------------

// Summary tiles at the top of the register. Every number comes from the database.
const tileStyle = xcss({
  backgroundColor: 'elevation.surface.sunken',
  borderRadius: 'border.radius.200',
  paddingBlock: 'space.150',
  paddingInline: 'space.300',
});

const StatTile = ({ value, label }) => (
  <Box xcss={tileStyle}>
    <Stack space="space.050">
      <Heading size="large">{String(value ?? 0)}</Heading>
      <Text>{label}</Text>
    </Stack>
  </Box>
);

const tabPanelStyle = xcss({ paddingBlockStart: 'space.200', width: '100%' });

// Keeps a ref like "D-A68AED" on one line: the cell can't shrink below this width,
// even when the window is narrow (B7).
const refCellStyle = xcss({ minWidth: '5.5rem' });

/** One work item that may go against (or relate to) an accepted decision, with the evidence. */
const AttentionItem = ({ flag, busy, onReview, onLink, onDismiss, onOpen }) => (
  <SectionMessage
    appearance={flag.kind === 'conflict' ? 'warning' : 'information'}
    title={`${flag.issueKey} ${flag.kind === 'conflict' ? 'may go against' : 'may relate to'} ${flag.ref}`}
  >
    <Stack space="space.100">
      <Text>
        <Strong>Work item:</Strong>{' '}
        {flag.url ? <Link href={flag.url} openNewTab>{flag.issueKey}</Link> : flag.issueKey}
        {flag.issueSummary ? ` · ${flag.issueSummary}` : ''}
      </Text>
      <Text>
        <Strong>Decision:</Strong> {`${flag.ref} · ${flag.title}`}
      </Text>
      {flag.decisionText ? <Text>{`What was decided: ${flag.decisionText}`}</Text> : null}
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
        <Button spacing="compact" appearance="subtle" onClick={() => onOpen(flag.ref)}>
          Open decision
        </Button>
      </Inline>
    </Stack>
  </SectionMessage>
);

const App = () => {
  const [filter, setFilter] = useState(FILTERS[0]);
  const [query, setQuery] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [decisions, setDecisions] = useState([]);
  const [counts, setCounts] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [openRef, setOpenRef] = useState(null);
  const [attention, setAttention] = useState([]);
  const [stats, setStats] = useState(null);
  // Which tab is open: chosen after the first load (Needs attention if anything needs it).
  const [tab, setTab] = useState(null);
  // False until the first load finishes. Until then only the heading and a spinner show,
  // so the tiles, tabs and buttons appear once, in their final places, and a click can't
  // land on "Link as conflict" or "Dismiss" when the page fills in.
  const [loaded, setLoaded] = useState(false);
  const [busyFlag, setBusyFlag] = useState(false);
  const [notice, setNotice] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await invoke('getRegister', { status: filter.value, q: appliedQuery });
      setDecisions(result?.decisions ?? []);
      setCounts(result?.counts ?? null);
      setAttention(result?.attention ?? []);
      setStats(result?.stats ?? null);
      setTab((current) => current ?? ((result?.attention?.length ?? 0) > 0 ? 0 : 1));
    } catch (e) {
      setError(`Couldn't load decisions: ${e.message}`);
    } finally {
      setLoading(false);
      setLoaded(true);
    }
  }, [filter, appliedQuery]);

  useEffect(() => {
    load();
  }, [load]);

  const ask = async () => {
    setError(null);
    try {
      await openAgent('Why did we make this choice?');
    } catch (e) {
      setError(e.message);
    }
  };

  // Link or dismiss a flagged work item from the register (same rules as the sidebar).
  const flagAction = async (name, flag, extra, done) => {
    setBusyFlag(true);
    setError(null);
    setNotice(null);
    try {
      const result = await invoke(name, { ref: flag.ref, issueKey: flag.issueKey, ...extra });
      if (result?.ok) {
        setNotice(done);
        await load();
      } else {
        setError(result?.error ?? 'That did not work. Please try again.');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyFlag(false);
    }
  };

  const reviewFlag = async (flag) => {
    setError(null);
    try {
      await openAgent(
        `Does ${flag.issueKey} go against decision ${flag.ref}? Check the work item and the decision, then tell me.`
      );
    } catch (e) {
      setError(e.message);
    }
  };

  const rows = decisions.map((d) => ({
    key: d.id,
    cells: [
      {
        key: d.ref,
        content: (
          <Box xcss={refCellStyle}>
            <Strong>{d.ref}</Strong>
          </Box>
        ),
      },
      { key: d.title.toLowerCase(), content: <Text>{d.title}</Text> },
      { key: d.status, content: <StatusLozenge status={d.status} /> },
      { key: d.decidedOn ?? '', content: <Text>{d.decidedOn ?? '—'}</Text> },
      {
        key: 'source',
        content: d.sourceUrl ? (
          <Link href={d.sourceUrl} openNewTab>{d.sourceTitle ?? 'Source'}</Link>
        ) : (
          <Text>—</Text>
        ),
      },
      { key: d.linkCount ?? 0, content: <Text>{String(d.linkCount ?? 0)}</Text> },
      {
        key: d.driftCount ?? 0,
        content: d.driftCount ? (
          <Lozenge appearance="moved">{`${d.driftCount} to review`}</Lozenge>
        ) : (
          <Text>—</Text>
        ),
      },
      {
        key: 'open',
        content: (
          <Button spacing="compact" onClick={() => setOpenRef(d.ref)}>
            Open
          </Button>
        ),
      },
    ],
  }));

  const summary = counts
    ? `${counts.accepted} accepted · ${counts.proposed} proposed · ${counts.superseded} superseded · ${counts.rejected} rejected`
    : '';

  // No decisions this person can see at all (a fresh install, usually): show
  // how to get started instead of an empty table.
  const total = counts ? Object.values(counts).reduce((sum, n) => sum + (Number(n) || 0), 0) : null;
  const isEmptySite = !loading && !error && total === 0;
  const isFiltered = filter.value !== FILTERS[0].value || Boolean(appliedQuery);

  const showAllCurrent = () => {
    setFilter(FILTERS[0]);
    setQuery('');
    setAppliedQuery('');
  };

  const header = (
    <Stack space="space.050">
      <Heading size="large">Decision Register</Heading>
      <Text>Keep track of what your team decided and why, and catch Jira work that goes against it.</Text>
      {summary && !isEmptySite ? <Text>{summary}</Text> : null}
    </Stack>
  );

  if (!loaded) {
    return (
      <Stack space="space.200">
        {header}
        <Spinner label="Loading decisions" />
      </Stack>
    );
  }

  if (isEmptySite) {
    return (
      <Stack space="space.200">
        {header}
        <EmptyState
          header="No decisions recorded yet"
          description="Decision Trail finds the decisions your team made in Confluence pages, keeps them here with their reasons, and warns you when new Jira work goes against them."
          headingLevel={2}
          primaryAction={<Button onClick={load}>Refresh</Button>}
        />
        <SectionMessage appearance="information" title="Get started in two minutes">
          <Stack space="space.100">
            <Text>
              1. Open a Confluence page where your team made decisions, such as design notes or meeting notes.
            </Text>
            <Text>
              2. Click <Strong>Decisions</Strong> under the page title, then <Strong>Capture decisions</Strong>. The
              Decision Trail agent lists what it found, with the sentence each decision came from. Nothing is saved
              until you confirm.
            </Text>
            <Text>
              3. Open any Jira work item. The <Strong>Decision Trail</Strong> section in its sidebar shows the
              decisions it is linked to, and warns you when the work may go against one.
            </Text>
          </Stack>
        </SectionMessage>
      </Stack>
    );
  }

  return (
    <Stack space="space.200">
      {header}

      {error ? <SectionMessage appearance="error"><Text>{error}</Text></SectionMessage> : null}
      {notice ? <SectionMessage appearance="success"><Text>{notice}</Text></SectionMessage> : null}

      {stats ? (
        <Inline space="space.200" rowSpace="space.200" shouldWrap>
          <StatTile value={stats.current} label="Current decisions" />
          <StatTile value={stats.flaggedWorkItems} label="Work items to review" />
          <StatTile value={stats.linkedWorkItems} label="Linked work items" />
          <StatTile value={stats.superseded} label="Superseded" />
        </Inline>
      ) : null}

      <Tabs id="register-tabs" selected={tab ?? 1} onChange={(index) => setTab(index)}>
        <TabList>
          <Tab>{`Needs attention (${attention.length})`}</Tab>
          <Tab>All decisions</Tab>
        </TabList>
        <TabPanel>
          <Box xcss={tabPanelStyle}>
            {loading && attention.length === 0 ? (
              <Spinner label="Loading" />
            ) : attention.length === 0 ? (
              <Text>
                Nothing needs attention. New and edited Jira work items are checked against accepted decisions
                automatically, and anything that may go against one shows up here.
              </Text>
            ) : (
              <Stack space="space.200">
                <Text>Work items that may go against, or relate to, an accepted decision. Conflicts are listed first.</Text>
                {attention.map((flag) => (
                  <AttentionItem
                    key={`${flag.issueKey}-${flag.ref}`}
                    flag={flag}
                    busy={busyFlag}
                    onReview={reviewFlag}
                    onLink={(f) =>
                      flagAction(
                        'linkDrift',
                        f,
                        { linkType: f.kind === 'conflict' ? 'conflicts' : 'affects' },
                        `Linked ${f.issueKey} to ${f.ref}.`
                      )
                    }
                    onDismiss={(f) => flagAction('dismissDrift', f, {}, `Dismissed the warning on ${f.issueKey}.`)}
                    onOpen={setOpenRef}
                  />
                ))}
              </Stack>
            )}
          </Box>
        </TabPanel>
        <TabPanel>
          <Box xcss={tabPanelStyle}>
            <Stack space="space.200">
            <Inline space="space.200" alignBlock="end" shouldWrap>
              <Stack space="space.050">
                <Label labelFor="register-filter">Show</Label>
                <Select
                  inputId="register-filter"
                  options={FILTERS}
                  value={filter}
                  onChange={(option) => option && setFilter(option)}
                />
              </Stack>
              <Stack space="space.050">
                <Label labelFor="register-search">Search</Label>
                <Textfield
                  id="register-search"
                  placeholder="e.g. postgres, deployment"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  width={280}
                />
              </Stack>
              <ButtonGroup label="Search actions">
                <Button appearance="primary" onClick={() => setAppliedQuery(query.trim())}>
                  Search
                </Button>
                {appliedQuery ? (
                  <Button
                    onClick={() => {
                      setQuery('');
                      setAppliedQuery('');
                    }}
                  >
                    Clear
                  </Button>
                ) : null}
                <Button onClick={load}>Refresh</Button>
                <Button appearance="subtle" onClick={ask}>Ask Decision Trail</Button>
              </ButtonGroup>
            </Inline>

            <DynamicTable
              caption={appliedQuery ? `Decisions matching "${appliedQuery}"` : undefined}
              head={HEAD}
              rows={rows}
              rowsPerPage={20}
              isLoading={loading}
              emptyView={
                <Stack space="space.100" alignInline="center">
                  <Text>No decisions match this view.</Text>
                  {isFiltered ? <Button onClick={showAllCurrent}>Show all current decisions</Button> : null}
                </Stack>
              }
            />
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>

      <ModalTransition>
        {openRef ? (
          <DecisionDetail refValue={openRef} onClose={() => setOpenRef(null)} onChanged={load} onOpen={setOpenRef} />
        ) : null}
      </ModalTransition>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
