import { useCallback, useRef, useState } from 'react';
import { fetchSimulationById } from '../api/simulationsApi';
import { executeSimulationNextTurn, fetchNextTurnBattlePreview } from '../api/simulationNextTurnApi';
import { buildNextTurnPayload, createApprovalDraft, validateApprovalDraft } from '../utils/battleRoundApprovalUi';
import { announceTurnAdvanced } from '../utils/chronicleUi';

const TURN_CONFLICT_CODES = new Set(['turn_in_progress', 'turn_already_processed']);

// Sledeci potez sa aktivnim bitkama prvo prikazuje predlog obracuna koji korisnik koriguje i odobrava.
// Zahtev nosi broj poteza koji je korisnik video, pa server ne obracunava isti potez dvaput (REQ-SW-520).
function useNextTurnApproval(simulationId, onAdvanced) {
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState({});
  const [approvalError, setApprovalError] = useState('');
  const inFlight = useRef(false);

  const openPreview = useCallback((nextPreview) => {
    setPreview(nextPreview);
    setDraft(createApprovalDraft(nextPreview.battles));
  }, []);

  const advance = useCallback(
    async (payload, turnNumber) => {
      const simulation = await executeSimulationNextTurn(simulationId, { ...payload, expectedTurnNumber: turnNumber });
      setPreview(null);
      setDraft({});
      announceTurnAdvanced(simulationId);
      onAdvanced(simulation);
    },
    [onAdvanced, simulationId]
  );

  const resolveTurnConflict = useCallback(
    async (requestError) => {
      if (!TURN_CONFLICT_CODES.has(requestError.code)) return false;
      setPreview(null);
      setDraft({});
      onAdvanced(await fetchSimulationById(simulationId));
      return true;
    },
    [onAdvanced, simulationId]
  );

  const runGuarded = useCallback(async (task) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setIsAdvancing(true);
    try {
      await task();
    } finally {
      inFlight.current = false;
      setIsAdvancing(false);
    }
  }, []);

  const startNextTurn = useCallback(
    () =>
      runGuarded(async () => {
        setError('');
        setApprovalError('');
        try {
          const nextPreview = await fetchNextTurnBattlePreview(simulationId);
          if (nextPreview.battles.length === 0) {
            await advance({}, nextPreview.turnNumber);
            return;
          }
          openPreview(nextPreview);
        } catch (requestError) {
          setError(requestError.message);
          await resolveTurnConflict(requestError).catch(() => false);
        }
      }),
    [advance, openPreview, resolveTurnConflict, runGuarded, simulationId]
  );

  const approve = useCallback(
    () =>
      runGuarded(async () => {
        const validationMessage = validateApprovalDraft(preview.battles, draft);
        if (validationMessage) {
          setApprovalError(validationMessage);
          return;
        }
        setApprovalError('');
        try {
          await advance(buildNextTurnPayload(preview.battles, draft), preview.turnNumber);
        } catch (requestError) {
          if (requestError.code === 'battle_round_stale' || requestError.code === 'battle_round_approval_missing') {
            openPreview(await fetchNextTurnBattlePreview(simulationId));
            setApprovalError(`${requestError.message} Predlog je osvezen; proveri ga i odobri ponovo.`);
          } else if (await resolveTurnConflict(requestError).catch(() => false)) {
            setError(requestError.message);
          } else {
            setApprovalError(requestError.message);
          }
        }
      }),
    [advance, draft, openPreview, preview, resolveTurnConflict, runGuarded, simulationId]
  );

  const cancel = useCallback(() => {
    setPreview(null);
    setDraft({});
    setApprovalError('');
  }, []);

  return { approvalError, approve, cancel, draft, error, isAdvancing, preview, setDraft, startNextTurn };
}

export default useNextTurnApproval;
