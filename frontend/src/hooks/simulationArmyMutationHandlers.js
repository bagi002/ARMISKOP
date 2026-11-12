import {
  convertSimulationArmyGroupType,
  createSimulationArmyGroup,
  deleteSimulationArmyGroup,
  refillSimulationArmyGroup,
  setSimulationArmyGroupFormation,
  updateSimulationArmyGroup,
  upgradeSimulationArmyGroupFromReserve
} from '../api/armyStructureApi';
import { fetchSimulationArmyById } from '../api/simulationsApi';
import { validateArmyGroupDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyCrossTransferHandlers } from './armyCrossTransferMutationHandlers';
import { resolveArmyWeaponMutationHandlers } from './armyWeaponMutationHandlers';

function resolveArmyMutationHandlers(context) {
  const { simulationId, armyId, army, groupModal, conversionGroup, setModalError, runArmyMutation } = context;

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
          nameIsAuto: draft.nameIsAuto,
          parentGroupId: draft.parentGroupId,
          unitType: draft.unitType,
          personnel: draft.personnel,
          autoRefill: draft.autoRefill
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

  const setGroupFormation = async (groupId, action) =>
    runArmyMutation(() => setSimulationArmyGroupFormation(simulationId, armyId, groupId, action), {
      closeModals: false,
      useModalError: false
    });

  // Brza izmjena ljudstva jedinice sa stranice Raspored (REQ-SW-467).
  const setGroupPersonnel = async (group, personnel) =>
    runArmyMutation(() => updateSimulationArmyGroup(simulationId, armyId, group.id, {
      name: group.name,
      parentGroupId: group.parentGroupId,
      personnel
    }), { closeModals: false, useModalError: false });

  const refillGroup = async (groupId) =>
    runArmyMutation(() => refillSimulationArmyGroup(simulationId, armyId, groupId), {
      closeModals: false,
      useModalError: false
    });

  const upgradeGroup = async (groupId) =>
    runArmyMutation(() => upgradeSimulationArmyGroupFromReserve(simulationId, armyId, groupId), {
      closeModals: false,
      useModalError: false
    });

  // Kupovina ide preko ugovora (REQ-SW-161); posle potpisa se osvezavaju vojska (isporuka sa stanja) i budzet.
  const submitWeaponStack = async () => {
    await runArmyMutation(() => fetchSimulationArmyById(simulationId, armyId), { refreshSimulation: true });
  };

  const { submitModernize, submitRetire, submitTransfer } = resolveArmyWeaponMutationHandlers(context);
  const { submitArmyWeaponTransfer, submitGroupArmyTransfer } = resolveArmyCrossTransferHandlers(context);

  return {
    deleteGroup,
    moveGroup,
    refillGroup,
    upgradeGroup,
    setGroupFormation,
    setGroupPersonnel,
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
