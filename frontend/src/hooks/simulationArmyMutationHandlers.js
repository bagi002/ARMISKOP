import {
  createSimulationArmyGroup,
  createSimulationArmyWeaponStack,
  deleteSimulationArmyGroup,
  modernizeSimulationArmyWeaponStack,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack,
  updateSimulationArmyGroup
} from '../api/armyStructureApi';
import {
  validateArmyGroupDraft,
  validateArmyWeaponStackDraft,
  validateModernizeDraft,
  validateRetireDraft,
  validateTransferDraft
} from '../utils/simulationArmyDetailsUi';

function resolveArmyMutationHandlers({
  simulationId,
  armyId,
  simulation,
  groupModal,
  transferStack,
  modernizeStack,
  retireStack,
  setModalError,
  runArmyMutation
}) {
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

  const deleteGroup = async (groupId) =>
    runArmyMutation(() => deleteSimulationArmyGroup(simulationId, armyId, groupId), {
      closeModals: false,
      useModalError: false
    });

  const submitWeaponStack = async (draft) => {
    const validationError = validateArmyWeaponStackDraft(draft, simulation);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    await runArmyMutation(() => createSimulationArmyWeaponStack(simulationId, armyId, draft), { refreshSimulation: true });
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

  const submitModernize = async (draft) => {
    const validationError = validateModernizeDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    if (!modernizeStack || Number(draft.quantity) > Number(modernizeStack.quantity)) {
      setModalError('Kolicina za modernizaciju je veca od dostupne kolicine u stack-u.');
      return;
    }
    if (Number(modernizeStack.modernizationLevel ?? 0) >= 3) {
      setModalError('Izabrani stack je vec dostigao maksimalni nivo modernizacije (3).');
      return;
    }

    await runArmyMutation(() => modernizeSimulationArmyWeaponStack(simulationId, armyId, modernizeStack.id, draft), {
      refreshSimulation: true
    });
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

  return { deleteGroup, submitGroup, submitModernize, submitRetire, submitTransfer, submitWeaponStack };
}

export { resolveArmyMutationHandlers };
