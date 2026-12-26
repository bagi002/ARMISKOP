import { useCallback, useEffect, useState } from 'react';
import { sendConfederationBudgetRequest, sendConfederationBudgetRequestToAll } from '../api/confederationBudgetRequestApi';
import { useToast } from '../components/ui';
import { averageShares } from '../utils/budgetShareDraftUi';
import { buildMemberDrafts, summarizeBulkRecipients, togglePot } from '../utils/confederationBudgetRequestUi';
import { loadScreenRecord, readScreenRecord } from '../utils/screenMemory';
import { screenRecords } from '../utils/screenRecords';

// Nacrti preporuka po republici i jedan za sve (REQ-SW-1478): { shares, pots, note }, za sve još i `useShares`.
function useBudgetRequestDrafts(simulationId, stateId) {
  const { notify } = useToast();
  const [record, setRecord] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [bulk, setBulk] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const apply = useCallback((next) => {
    const { eligible } = summarizeBulkRecipients(next.members);
    setRecord(next);
    setDrafts(buildMemberDrafts(next.members));
    setBulk((current) => current ?? {
      useShares: true, shares: averageShares(eligible.length ? eligible : next.members), pots: ['infrastructure', 'industry'], note: ''
    });
  }, []);

  useEffect(() => {
    let active = true;
    const source = screenRecords.budgetRequests(simulationId, stateId);
    const known = readScreenRecord(source);
    if (known) apply(known);
    loadScreenRecord(source, { recent: true })
      .then((next) => active && next !== known && apply(next))
      .catch((loadError) => active && setError(loadError.message));
    return () => {
      active = false;
    };
  }, [simulationId, stateId, apply]);

  const run = async (action, title) => {
    setBusy(true);
    setError('');
    try {
      const next = await action();
      apply(next);
      notify({ tone: 'green', title, message: next.message });
    } catch (sendError) {
      setError(sendError.message);
    } finally {
      setBusy(false);
    }
  };
  const changeMember = (id, changes) => setDrafts((current) => ({ ...current, [id]: { ...current[id], ...changes } }));
  const changeBulk = (changes) => setBulk((current) => ({ ...current, ...changes }));

  return {
    record, drafts, bulk, error, busy, changeMember, changeBulk,
    toggleMemberPot: (id, pot) => changeMember(id, { pots: togglePot(drafts[id].pots, pot) }),
    toggleBulkPot: (pot) => changeBulk({ pots: togglePot(bulk.pots, pot) }),
    copyToAll: (id) => setBulk({ ...drafts[id], useShares: true }),
    send: (member) => run(() => {
      const { shares, pots, note } = drafts[member.stateId];
      return sendConfederationBudgetRequest(simulationId, stateId, member.stateId, pots, { targetShares: shares, note });
    }, `Preporuka za ${member.name}`),
    sendAll: () => run(() => sendConfederationBudgetRequestToAll(simulationId, stateId, bulk.pots,
      { targetShares: bulk.useShares ? bulk.shares : null, note: bulk.note }), 'Preporuka za sve republike')
  };
}

export default useBudgetRequestDrafts;
