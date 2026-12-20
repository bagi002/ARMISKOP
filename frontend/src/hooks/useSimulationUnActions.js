import { useCallback, useState } from 'react';
import { UN_SNAPSHOT_CHANGED } from '../utils/unDeskUi';
import {
  closeSimulationUnMembershipRequest,
  createSimulationUnMembershipRequest,
  endSimulationUnMembership,
  voteSimulationUnMembershipRequest
} from '../api/simulationUnMembershipApi';
import {
  closeSimulationUnResolution,
  createSimulationUnResolution,
  voteSimulationUnResolution
} from '../api/simulationUnResolutionApi';
import {
  createSimulationUnArmy,
  createSimulationUnImfLoan,
  createSimulationUnTransfer,
  withdrawSimulationUnImfLoan
} from '../api/simulationUnTreasuryApi';
import {
  buildResolutionRulesPayload,
  validateResolutionDraft,
  validateUnArmyDraft,
  validateUnImfLoanDraft,
  validateUnTransferDraft
} from '../utils/simulationUnUi';

const emptyFeedback = { tone: '', message: '' };

function useSimulationUnActions(simulationId, setSimulation) {
  const [feedback, setFeedback] = useState(emptyFeedback);
  const [isBusy, setIsBusy] = useState(false);

  const clearFeedback = useCallback(() => setFeedback(emptyFeedback), []);

  const runUnAction = useCallback(
    async (executeAction, successMessage, validationError = '') => {
      if (validationError) {
        setFeedback({ tone: 'error', message: validationError });
        return false;
      }

      try {
        setIsBusy(true);
        setFeedback(emptyFeedback);
        const simulation = await executeAction();
        setSimulation(simulation);
        globalThis.dispatchEvent?.(new CustomEvent(UN_SNAPSHOT_CHANGED, { detail: simulation }));
        setFeedback({ tone: 'success', message: successMessage });
        return true;
      } catch (actionError) {
        setFeedback({ tone: 'error', message: actionError.message });
        return false;
      } finally {
        setIsBusy(false);
      }
    },
    [setSimulation]
  );

  return {
    feedback,
    isBusy,
    clearFeedback,
    requestMembership: (stateId) =>
      runUnAction(
        () => createSimulationUnMembershipRequest(simulationId, { stateId }),
        'Zahtjev za prijem u UN je evidentiran.'
      ),
    voteMembership: (requestId, voterStateId, vote) =>
      runUnAction(
        () => voteSimulationUnMembershipRequest(simulationId, requestId, { voterStateId, vote }),
        'Glas o prijemu je upisan.'
      ),
    closeMembershipVote: (requestId) =>
      runUnAction(
        () => closeSimulationUnMembershipRequest(simulationId, requestId),
        'Glasanje o prijemu je zatvoreno.'
      ),
    endMembership: (stateId, mode) =>
      runUnAction(
        () => endSimulationUnMembership(simulationId, stateId, { mode }),
        mode === 'expulsion' ? 'Članica je isključena iz UN.' : 'Članica je istupila iz UN.'
      ),
    createResolution: (draft) =>
      runUnAction(
        () => createSimulationUnResolution(simulationId, { ...draft, rules: buildResolutionRulesPayload(draft) }),
        'Rezolucija je predložena i poslata na glasanje.',
        validateResolutionDraft(draft)
      ),
    voteResolution: (resolutionId, voterStateId, vote) =>
      runUnAction(
        () => voteSimulationUnResolution(simulationId, resolutionId, { voterStateId, vote }),
        'Glas o rezoluciji je upisan.'
      ),
    closeResolutionVote: (resolutionId) =>
      runUnAction(
        () => closeSimulationUnResolution(simulationId, resolutionId),
        'Glasanje o rezoluciji je zatvoreno.'
      ),
    createTransfer: (draft) =>
      runUnAction(
        () => createSimulationUnTransfer(simulationId, draft),
        'Transfer ka UN trezoru je izvršen.',
        validateUnTransferDraft(draft)
      ),
    createArmy: (draft) =>
      runUnAction(() => createSimulationUnArmy(simulationId, draft), 'UN vojska je kreirana.', validateUnArmyDraft(draft)),
    createImfLoan: (draft) =>
      runUnAction(
        () => createSimulationUnImfLoan(simulationId, draft),
        'Predlog MMF kredita je sačuvan; isplaćuje se kada ga usvojena rezolucija odobri.',
        validateUnImfLoanDraft(draft)
      ),
    withdrawImfLoan: (loan) =>
      runUnAction(() => withdrawSimulationUnImfLoan(simulationId, loan), 'Predlog MMF kredita je povučen.')
  };
}

export default useSimulationUnActions;
