import { useState } from 'react';
import { createSimulationUnArmy, createSimulationUnImfLoan, createSimulationUnMembershipRequest, createSimulationUnResolution, createSimulationUnTransfer, voteSimulationUnMembershipRequest, voteSimulationUnResolution } from '../api/simulationUnApi';
import { createDefaultResolutionDraft, validateResolutionDraft, validateUnArmyDraft, validateUnImfLoanDraft, validateUnTransferDraft } from '../utils/simulationUnUi';

function useSimulationUnActions(simulationId, setSimulation) {
  const [resolutionDraft, setResolutionDraft] = useState(createDefaultResolutionDraft());
  const [membershipError, setMembershipError] = useState('');
  const [membershipMessage, setMembershipMessage] = useState('');
  const [resolutionError, setResolutionError] = useState('');
  const [resolutionMessage, setResolutionMessage] = useState('');
  const [transferError, setTransferError] = useState('');
  const [transferMessage, setTransferMessage] = useState('');
  const [imfLoanError, setImfLoanError] = useState('');
  const [imfLoanMessage, setImfLoanMessage] = useState('');
  const [armyError, setArmyError] = useState('');
  const [armyMessage, setArmyMessage] = useState('');
  const [isSubmittingMembershipAction, setIsSubmittingMembershipAction] = useState(false);
  const [isSubmittingResolutionAction, setIsSubmittingResolutionAction] = useState(false);
  const [isSubmittingTransfer, setIsSubmittingTransfer] = useState(false);
  const [isSubmittingImfLoan, setIsSubmittingImfLoan] = useState(false);
  const [isSubmittingArmy, setIsSubmittingArmy] = useState(false);

  const handleCreateMembershipRequest = async (stateId) => {
    try {
      setIsSubmittingMembershipAction(true);
      setMembershipError('');
      setMembershipMessage('');
      const response = await createSimulationUnMembershipRequest(simulationId, { stateId });
      setSimulation(response);
      setMembershipMessage('UN zahtev za clanstvo je evidentiran.');
      return true;
    } catch (requestError) {
      setMembershipError(requestError.message);
      return false;
    } finally {
      setIsSubmittingMembershipAction(false);
    }
  };

  const handleVoteMembershipRequest = async (requestId, voterStateId, vote) => {
    try {
      setIsSubmittingMembershipAction(true);
      setMembershipError('');
      setMembershipMessage('');
      const response = await voteSimulationUnMembershipRequest(simulationId, requestId, { voterStateId, vote });
      setSimulation(response);
      setMembershipMessage('Glas o zahtevu za clanstvo je upisan.');
      return true;
    } catch (voteError) {
      setMembershipError(voteError.message);
      return false;
    } finally {
      setIsSubmittingMembershipAction(false);
    }
  };

  const handleCreateResolution = async () => {
    const validationError = validateResolutionDraft(resolutionDraft);
    if (validationError) {
      setResolutionError(validationError);
      return false;
    }
    try {
      setIsSubmittingResolutionAction(true);
      setResolutionError('');
      setResolutionMessage('');
      const response = await createSimulationUnResolution(simulationId, resolutionDraft);
      setSimulation(response);
      setResolutionDraft(createDefaultResolutionDraft());
      setResolutionMessage('UN rezolucija je kreirana i poslata na glasanje.');
      return true;
    } catch (createError) {
      setResolutionError(createError.message);
      return false;
    } finally {
      setIsSubmittingResolutionAction(false);
    }
  };

  const handleVoteResolution = async (resolutionId, voterStateId, vote) => {
    try {
      setIsSubmittingResolutionAction(true);
      setResolutionError('');
      setResolutionMessage('');
      const response = await voteSimulationUnResolution(simulationId, resolutionId, { voterStateId, vote });
      setSimulation(response);
      setResolutionMessage('Glas o UN rezoluciji je upisan.');
      return true;
    } catch (voteError) {
      setResolutionError(voteError.message);
      return false;
    } finally {
      setIsSubmittingResolutionAction(false);
    }
  };

  const handleCreateTransfer = async (transferDraft) => {
    const validationError = validateUnTransferDraft(transferDraft);
    if (validationError) {
      setTransferError(validationError);
      return false;
    }
    try {
      setIsSubmittingTransfer(true);
      setTransferError('');
      setTransferMessage('');
      const response = await createSimulationUnTransfer(simulationId, transferDraft);
      setSimulation(response);
      setTransferMessage('Transfer budzeta ka UN je uspesno izvrsen.');
      return true;
    } catch (createError) {
      setTransferError(createError.message);
      return false;
    } finally {
      setIsSubmittingTransfer(false);
    }
  };

  const handleCreateArmy = async (armyDraft) => {
    const validationError = validateUnArmyDraft(armyDraft);
    if (validationError) {
      setArmyError(validationError);
      return false;
    }
    try {
      setIsSubmittingArmy(true);
      setArmyError('');
      setArmyMessage('');
      const response = await createSimulationUnArmy(simulationId, armyDraft);
      setSimulation(response);
      setArmyMessage('UN vojska je uspesno kreirana.');
      return true;
    } catch (createError) {
      setArmyError(createError.message);
      return false;
    } finally {
      setIsSubmittingArmy(false);
    }
  };

  const handleCreateImfLoan = async (imfLoanDraft) => {
    const validationError = validateUnImfLoanDraft(imfLoanDraft);
    if (validationError) {
      setImfLoanError(validationError);
      return false;
    }
    try {
      setIsSubmittingImfLoan(true);
      setImfLoanError('');
      setImfLoanMessage('');
      const response = await createSimulationUnImfLoan(simulationId, imfLoanDraft);
      setSimulation(response);
      setImfLoanMessage('MMF kredit je odobren i sredstva su isplacena iz UN trezora.');
      return true;
    } catch (createError) {
      setImfLoanError(createError.message);
      return false;
    } finally {
      setIsSubmittingImfLoan(false);
    }
  };

  return {
    resolutionDraft,
    membershipError,
    membershipMessage,
    resolutionError,
    resolutionMessage,
    transferError,
    transferMessage,
    imfLoanError,
    imfLoanMessage,
    armyError,
    armyMessage,
    isSubmittingMembershipAction,
    isSubmittingResolutionAction,
    isSubmittingTransfer,
    isSubmittingImfLoan,
    isSubmittingArmy,
    setResolutionDraft,
    handleCreateMembershipRequest,
    handleVoteMembershipRequest,
    handleCreateResolution,
    handleVoteResolution,
    handleCreateTransfer,
    handleCreateImfLoan,
    handleCreateArmy
  };
}

export default useSimulationUnActions;
