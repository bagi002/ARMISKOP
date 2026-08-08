import {
  convertSimulationArmyGroupType,
  createSimulationArmyGroup,
  createSimulationArmyWeaponStack,
  deleteSimulationArmyGroup,
  updateSimulationArmyGroup
} from '../api/armyStructureApi';
import { validateArmyGroupDraft, validateArmyWeaponStackDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyCrossTransferHandlers } from './armyCrossTransferMutationHandlers';
import { resolveArmyWeaponMutationHandlers } from './armyWeaponMutationHandlers';

function resolveArmyMutationHandlers(context) {
  const { simulationId, armyId, army, simulation, groupModal, conversionGroup, setModalError, runArmyMutation } = context;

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

  const submitGroupConversion = async (payload) => {
    if (!conversionGroup) {
      setModalError('Cvor za promenu tipa nije izabran.');
      return;
    }

    await runArmyMutation(() => convertSimulationArmyGroupType(simulationId, armyId, conversionGroup.id, payload));
  };

  const moveGroup = async (groupId, targetParentGroupId) =>
    runArmyMutation(
      async () => {
        const sourceGroup = army?.groups?.find((group) => Number(group.id) === Number(groupId));

        if (!sourceGroup) {
          throw new Error('Grupa ili jedinica za premestanje nije pronadjena.');
        }

        return updateSimulationArmyGroup(simulationId, armyId, sourceGroup.id, {
          name: sourceGroup.name,
          parentGroupId: targetParentGroupId
        });
      },
      { closeModals: false, useModalError: false }
    );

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

  const { submitModernize, submitRetire, submitTransfer } = resolveArmyWeaponMutationHandlers(context);
  const { submitArmyWeaponTransfer, submitGroupArmyTransfer } = resolveArmyCrossTransferHandlers(context);

  return {
    deleteGroup,
    moveGroup,
    submitArmyWeaponTransfer,
    submitGroup,
    submitGroupArmyTransfer,
    submitGroupConversion,
    submitModernize,
    submitRetire,
    submitTransfer,
    submitWeaponStack
  };
}

export { resolveArmyMutationHandlers };
