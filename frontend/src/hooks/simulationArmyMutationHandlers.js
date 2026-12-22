import {
  convertSimulationArmyGroupType,
  createSimulationArmyGroup,
  createSimulationArmyGroupsBulk,
  deleteSimulationArmyGroup,
  disbandSimulationArmyUnit,
  setSimulationArmyGroupFormation,
  updateSimulationArmyGroup
} from '../api/armyStructureApi';
import { postArmyGroupBatch } from '../api/armyGroupBatchApi';
import { fetchSimulationArmyById } from '../api/simulationsApi';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { describeGroupBatch } from '../utils/armyGroupBatchUi';
import { describeGroupMove } from '../utils/armyNoticeUi';
import { formatRoundedNumber } from '../utils/displayNumber';
import { validateArmyGroupDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyCrossTransferHandlers } from './armyCrossTransferMutationHandlers';
import { resolveArmyQuickActionHandlers } from './armyQuickActionHandlers';
import { resolveArmyWeaponMutationHandlers } from './armyWeaponMutationHandlers';

const INLINE_ACTION_OPTIONS = Object.freeze({ closeModals: false, useModalError: false });

function resolveArmyMutationHandlers(context) {
  const { simulationId, armyId, army, groupModal, conversionGroup, setModalError, runArmyMutation } = context;

  const submitGroup = async (draft) => {
    const validationError = validateArmyGroupDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    if (groupModal.mode === 'edit' && groupModal.targetGroup) {
      await runArmyMutation(
        () =>
          updateSimulationArmyGroup(simulationId, armyId, groupModal.targetGroup.id, {
            name: draft.name,
            nameIsAuto: draft.nameIsAuto,
            parentGroupId: draft.parentGroupId,
            unitType: draft.unitType,
            personnel: draft.personnel,
            autoRefill: draft.autoRefill
          }),
        { successMessage: 'Izmjene čvora su sačuvane.' }
      );
      return;
    }

    if (draft.type === 'unit' && Number(draft.count) > 1) {
      await runArmyMutation(() => createSimulationArmyGroupsBulk(simulationId, armyId, draft), {
        successMessage: `Dodato jedinica: ${Number(draft.count)}.`
      });
      return;
    }

    await runArmyMutation(() => createSimulationArmyGroup(simulationId, armyId, draft), {
      successMessage: (_previous, updated) => (updated?.formationRequest
        ? `Vlada u egzilu: zahtjev za formiranje jedinice poslat matičnoj državi ${updated.formationRequest.patron?.name ?? ''}.`
        : 'Novi čvor je dodat u vojsku.')
    });
  };

  const submitGroupConversion = async (payload) => {
    if (!conversionGroup) {
      setModalError('Čvor za promjenu tipa nije izabran.');
      return;
    }

    await runArmyMutation(() => convertSimulationArmyGroupType(simulationId, armyId, conversionGroup.id, payload), {
      successMessage: `Tip čvora "${resolveArmyGroupDisplayName(conversionGroup)}" je promijenjen.`
    });
  };

  const moveGroup = async (groupId, targetParentGroupId) =>
    runArmyMutation(
      async () => {
        const sourceGroup = army?.groups?.find((group) => Number(group.id) === Number(groupId));

        if (!sourceGroup) {
          throw new Error('Grupa ili jedinica za premještanje nije pronađena.');
        }

        return updateSimulationArmyGroup(simulationId, armyId, sourceGroup.id, {
          name: sourceGroup.name,
          parentGroupId: targetParentGroupId
        });
      },
      { ...INLINE_ACTION_OPTIONS, successMessage: describeGroupMove(groupId, targetParentGroupId) }
    );

  // Radnja nad više izabranih grupa (REQ-SW-1360); vraća ishod servera, a null kada nije uspjela.
  const runGroupBatch = async (payload) => {
    let outcome = null;
    await runArmyMutation(async () => {
      const updated = await postArmyGroupBatch(simulationId, armyId, payload);
      outcome = updated.batch ?? {};
      return updated;
    }, { ...INLINE_ACTION_OPTIONS, successMessage: describeGroupBatch(payload) });
    return outcome;
  };

  const deleteGroup = async (group) =>
    runArmyMutation(() => deleteSimulationArmyGroup(simulationId, armyId, group.id), {
      ...INLINE_ACTION_OPTIONS,
      successMessage: `Čvor "${resolveArmyGroupDisplayName(group)}" je obrisan.`
    });

  const disbandUnit = async (group) =>
    runArmyMutation(() => disbandSimulationArmyUnit(simulationId, armyId, group.id), {
      ...INLINE_ACTION_OPTIONS,
      successMessage: `Jedinica "${resolveArmyGroupDisplayName(group)}" je raspuštena: ljudstvo demobilisano, naoružanje u Rezervi.`
    });

  const setGroupFormation = async (group, action) =>
    runArmyMutation(() => setSimulationArmyGroupFormation(simulationId, armyId, group.id, action), {
      ...INLINE_ACTION_OPTIONS,
      successMessage: `"${resolveArmyGroupDisplayName(group)}": ${action === 'activate' ? 'pokrenuta je aktivacija' : 'pokrenut je prelazak u rezervni sastav'}.`
    });

  // Brza izmjena ljudstva jedinice sa stranice Raspored (REQ-SW-467).
  const setGroupPersonnel = async (group, personnel) =>
    runArmyMutation(
      () =>
        updateSimulationArmyGroup(simulationId, armyId, group.id, {
          name: group.name,
          parentGroupId: group.parentGroupId,
          personnel
        }),
      {
        ...INLINE_ACTION_OPTIONS,
        successMessage: `Ljudstvo "${resolveArmyGroupDisplayName(group)}": ${formatRoundedNumber(personnel)} ljudi.`
      }
    );

  // Kupovina ide preko ugovora (REQ-SW-161); posle potpisa se osvezavaju vojska (isporuka sa stanja) i budzet.
  const submitWeaponStack = async () => {
    await runArmyMutation(() => fetchSimulationArmyById(simulationId, armyId), { refreshSimulation: true });
  };

  const { submitModernize, submitRetire, submitTransfer } = resolveArmyWeaponMutationHandlers(context);
  const { submitArmyWeaponTransfer, submitGroupArmyTransfer } = resolveArmyCrossTransferHandlers(context);
  const { consolidateNode, pullNodeFromLessElite, refillNode, sendStackToReserve, setGroupEliteLevel, upgradeNode } = resolveArmyQuickActionHandlers(context);

  return {
    consolidateNode,
    deleteGroup,
    disbandUnit,
    moveGroup,
    pullNodeFromLessElite,
    refillNode,
    runGroupBatch,
    sendStackToReserve,
    setGroupEliteLevel,
    setGroupFormation,
    setGroupPersonnel,
    submitArmyWeaponTransfer,
    submitGroup,
    submitGroupArmyTransfer,
    submitGroupConversion,
    submitModernize,
    submitRetire,
    submitTransfer,
    submitWeaponStack,
    upgradeNode
  };
}

export { resolveArmyMutationHandlers };
