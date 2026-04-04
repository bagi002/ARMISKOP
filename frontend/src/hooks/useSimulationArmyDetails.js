import { useEffect, useMemo, useState } from 'react';
import {
  createSimulationArmyGroup,
  createSimulationArmyWeaponStack,
  deleteSimulationArmyGroup,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack,
  updateSimulationArmyGroup
} from '../api/armyStructureApi';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';
import {
  createEmptyArmyGroupDraft,
  validateArmyGroupDraft,
  validateArmyWeaponStackDraft,
  validateRetireDraft,
  validateTransferDraft
} from '../utils/simulationArmyDetailsUi';
import { resolveParentGroupOptions } from './simulationArmyDetailsHelpers';

function useSimulationArmyDetails(simulationId, armyId) {
  const [simulation, setSimulation] = useState(null);
  const [army, setArmy] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');
  const [actionError, setActionError] = useState('');
  const [groupModal, setGroupModal] = useState({ isOpen: false, mode: 'create', targetGroup: null, initialDraft: createEmptyArmyGroupDraft() });
  const [isWeaponModalOpen, setIsWeaponModalOpen] = useState(false);
  const [transferStack, setTransferStack] = useState(null);
  const [retireStack, setRetireStack] = useState(null);
  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    setError('');

    async function loadArmyDetails() {
      try {
        const [simulationResponse, armyResponse] = await Promise.all([
          fetchSimulationById(simulationId),
          fetchSimulationArmyById(simulationId, armyId)
        ]);
        if (!isActive) {
          return;
        }
        setSimulation(simulationResponse);
        setArmy(armyResponse);
        setError('');
      } catch (loadError) {
        if (isActive) {
          setError(loadError.message);
        }
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }
    loadArmyDetails();
    return () => {
      isActive = false;
    };
  }, [armyId, simulationId]);
  const groupNameById = useMemo(() => new Map((army?.groups ?? []).map((group) => [group.id, group.name])), [army?.groups]);
  const parentGroupOptions = useMemo(() => {
    const groups = army?.groups ?? [];
    const targetGroup = groupModal.mode === 'edit' ? groupModal.targetGroup : null;
    return resolveParentGroupOptions(groups, targetGroup);
  }, [army?.groups, groupModal.mode, groupModal.targetGroup]);
  const closeAllModals = () => {
    setGroupModal({ isOpen: false, mode: 'create', targetGroup: null, initialDraft: createEmptyArmyGroupDraft() });
    setIsWeaponModalOpen(false);
    setTransferStack(null);
    setRetireStack(null);
    setModalError('');
  };
  const runArmyMutation = async (runner, options = {}) => {
    const { closeModals = true, useModalError = true, refreshSimulation = false } = options;
    try {
      setIsSaving(true);
      setActionError('');
      const updatedArmy = await runner();
      setArmy(updatedArmy);

      if (refreshSimulation) {
        try {
          const refreshedSimulation = await fetchSimulationById(simulationId);
          setSimulation(refreshedSimulation);
        } catch (_refreshError) {
          // Kupovina je uspesno sacuvana; zadrzavamo postojece stanje simulacije ako osvezenje ne uspe.
        }
      }

      if (closeModals) {
        closeAllModals();
      }
    } catch (saveError) {
      if (useModalError) {
        setModalError(saveError.message);
      } else {
        setActionError(saveError.message);
      }
    } finally {
      setIsSaving(false);
    }
  };
  const submitGroup = async (draft) => {
    const validationError = validateArmyGroupDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    if (groupModal.mode === 'edit' && groupModal.targetGroup) {
      await runArmyMutation(() =>
        updateSimulationArmyGroup(simulationId, armyId, groupModal.targetGroup.id, {
          name: draft.name,
          parentGroupId: draft.parentGroupId
        })
      );
      return;
    }
    await runArmyMutation(() => createSimulationArmyGroup(simulationId, armyId, draft));
  };
  const deleteGroup = async (groupId) => {
    await runArmyMutation(() => deleteSimulationArmyGroup(simulationId, armyId, groupId), {
      closeModals: false,
      useModalError: false
    });
  };
  const submitWeaponStack = async (draft) => {
    const validationError = validateArmyWeaponStackDraft(draft, simulation);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    await runArmyMutation(() => createSimulationArmyWeaponStack(simulationId, armyId, draft), {
      refreshSimulation: true
    });
  };
  const submitTransfer = async (draft) => {
    const validationError = validateTransferDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    if (!transferStack || Number(draft.quantity) > Number(transferStack.quantity)) {
      setModalError('Kolicina za prebacivanje je veca od dostupne kolicine u stack-u.');
      return;
    }
    await runArmyMutation(() => transferSimulationArmyWeaponStack(simulationId, armyId, transferStack.id, draft));
  };
  const submitRetire = async (draft) => {
    const validationError = validateRetireDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    if (!retireStack || Number(draft.quantity) > Number(retireStack.quantity)) {
      setModalError('Kolicina za povlacenje je veca od dostupne kolicine u stack-u.');
      return;
    }
    await runArmyMutation(() => retireSimulationArmyWeaponStack(simulationId, armyId, retireStack.id, draft));
  };
  return {
    actionError,
    army,
    closeAllModals,
    deleteGroup,
    error,
    groupModal,
    groupNameById,
    isLoading,
    isSaving,
    isWeaponModalOpen,
    modalError,
    parentGroupOptions,
    retireStack,
    setGroupModal,
    setIsWeaponModalOpen,
    setModalError,
    setRetireStack,
    setTransferStack,
    simulation,
    submitGroup,
    submitRetire,
    submitTransfer,
    submitWeaponStack,
    transferStack
  };
}

export default useSimulationArmyDetails;
