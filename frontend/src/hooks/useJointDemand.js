import { useCallback, useEffect, useRef, useState } from 'react';
import { answerRightsDemands, fetchRightsDemands } from '../api/simulationGovernmentApi';
import { buildAnswerPayload, buildDemandRows, summarizeAnswers } from '../utils/jointDemandUi';

// Stanje zajedničke odluke o zahtjevima republika (REQ-SW-1410): podaci za poređenje, nacrt i slanje.
// Odluke se pamte pri otvaranju, pa osvježen red depeša ne briše nacrt ni ispisane greške.
function useJointDemand(simulationId, decisions) {
  const [group] = useState(decisions);
  const stateId = group[0].stateId;
  const [details, setDetails] = useState({ demands: [], error: '', isLoading: true });
  const [draft, setDraft] = useState({});
  const [results, setResults] = useState({});
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);
  const lock = useRef(false);

  const load = useCallback(async () => {
    setDetails((current) => ({ ...current, error: '', isLoading: true }));
    try {
      const record = await fetchRightsDemands(simulationId, stateId);
      setDetails({ demands: record.demands ?? [], error: '', isLoading: false });
    } catch (loadError) {
      setDetails({ demands: [], error: loadError.message, isLoading: false });
    }
  }, [simulationId, stateId]);
  useEffect(() => { load(); }, [load]);

  const rows = buildDemandRows(group, details.demands).map((row) => ({ ...row, result: results[row.id] ?? null }));
  const openRows = rows.filter((row) => !row.result || row.result.isOpen);

  const setAnswer = (row, patch) => setDraft((current) => ({
    ...current, [row.id]: { answer: '', percent: String(row.requested ?? ''), ...current[row.id], ...patch }
  }));
  const fillAll = (answer) => setDraft((current) => ({
    ...current, ...Object.fromEntries(openRows.map((row) => [row.id, { percent: String(row.requested ?? ''), ...current[row.id], answer }]))
  }));

  // Vraća brojeve odluka koje više ne čekaju kad je sve prošlo; kad nešto nije, red pokazuje grešku.
  const send = async () => {
    const answers = buildAnswerPayload(openRows, draft);
    if (lock.current || !answers.length) return null;
    lock.current = true;
    setIsSending(true);
    setError('');
    try {
      const { results: outcomes } = await answerRightsDemands(simulationId, stateId, answers);
      setResults((current) => ({ ...current, ...Object.fromEntries(outcomes.map((entry) => [entry.decisionId, entry])) }));
      return outcomes.every((entry) => entry.status === 'answered') ? outcomes.map((entry) => entry.decisionId) : null;
    } catch (sendError) {
      setError(sendError.message);
      return null;
    } finally {
      lock.current = false;
      setIsSending(false);
    }
  };

  return {
    rows, draft, details, error, isSending, setAnswer, fillAll, send, reload: load,
    summary: summarizeAnswers(openRows, draft),
    resolvedIds: rows.filter((row) => row.result && !row.result.isOpen).map((row) => row.id)
  };
}

export default useJointDemand;
