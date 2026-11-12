import { useCallback, useState } from 'react';
import { executeSimulationNextTurn, fetchNextTurnBattlePreview } from '../api/simulationNextTurnApi';
import { buildNextTurnPayload, createApprovalDraft, validateApprovalDraft } from '../utils/battleRoundApprovalUi';
import { announceTurnAdvanced } from '../utils/chronicleUi';

// Sledeci potez sa aktivnim bitkama prvo prikazuje predlog obracuna koji korisnik koriguje i odobrava.
function useNextTurnApproval(simulationId, onAdvanced) {
  const [isAdvancing, setIsAdvancing] = useState(false);
  const [error, setError] = useState('');
  const [preview, setPreview] = useState(null);
  const [draft, setDraft] = useState({});
  const [approvalError, setApprovalError] = useState('');

  const openPreview = useCallback((nextPreview) => {
    setPreview(nextPreview);
    setDraft(createApprovalDraft(nextPreview.battles));
  }, []);

  const advance = useCallback(
    async (payload) => {
      const simulation = await executeSimulationNextTurn(simulationId, payload);
      setPreview(null);
      setDraft({});
      announceTurnAdvanced(simulationId);
      onAdvanced(simulation);
    },
    [onAdvanced, simulationId]
  );

  const startNextTurn = useCallback(async () => {
    setIsAdvancing(true);
    setError('');
    setApprovalError('');

    try {
      const nextPreview = await fetchNextTurnBattlePreview(simulationId);

      if (nextPreview.battles.length === 0) {
        await advance({});
        return;
      }

      openPreview(nextPreview);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsAdvancing(false);
    }
  }, [advance, openPreview, simulationId]);

  const approve = useCallback(async () => {
    const validationMessage = validateApprovalDraft(preview.battles, draft);

    if (validationMessage) {
      setApprovalError(validationMessage);
      return;
    }

    setIsAdvancing(true);
    setApprovalError('');

    try {
      await advance(buildNextTurnPayload(preview.battles, draft));
    } catch (requestError) {
      if (requestError.code === 'battle_round_stale' || requestError.code === 'battle_round_approval_missing') {
        openPreview(await fetchNextTurnBattlePreview(simulationId));
        setApprovalError(`${requestError.message} Predlog je osvezen; proveri ga i odobri ponovo.`);
      } else {
        setApprovalError(requestError.message);
      }
    } finally {
      setIsAdvancing(false);
    }
  }, [advance, draft, openPreview, preview, simulationId]);

  const cancel = useCallback(() => {
    setPreview(null);
    setDraft({});
    setApprovalError('');
  }, []);

  return { approvalError, approve, cancel, draft, error, isAdvancing, preview, setDraft, startNextTurn };
}

export default useNextTurnApproval;
