import {
  transferSimulationArmyGroupToArmy,
  transferSimulationArmyWeaponStackToArmy
} from '../api/armyCrossTransferApi';
import { createHoldingDistributionAllocator, isAggregatedStack, resolveStackSplitPlan } from '../utils/holdingAggregatedStackActions';
import { validateArmyWeaponArmyTransferDraft } from '../utils/simulationArmyDetailsUi';

function resolveArmyCrossTransferHandlers({
  simulationId,
  armyId,
  armyTransferStack,
  groupArmyTransferGroup,
  setModalError,
  runArmyMutation
}) {
  const submitArmyWeaponTransfer = async (draft) => {
    const validationError = validateArmyWeaponArmyTransferDraft(draft);

    if (validationError) {
      setModalError(validationError);
      return;
    }

    if (!armyTransferStack || Number(draft.quantity) > Number(armyTransferStack.quantity)) {
      setModalError('Kolicina za prebacivanje je veca od dostupne kolicine u stack-u.');
      return;
    }

    if (isAggregatedStack(armyTransferStack)) {
      let transferPlan = [];

      try {
        transferPlan = resolveStackSplitPlan(armyTransferStack.sourceStacks, Number(draft.quantity));
      } catch (splitError) {
        setModalError(splitError.message);
        return;
      }

      const allocateHoldingDistribution = createHoldingDistributionAllocator(draft.holdingDistribution);

      await runArmyMutation(async () => {
        let updatedArmy = null;

        for (const chunk of transferPlan) {
          updatedArmy = await transferSimulationArmyWeaponStackToArmy(simulationId, armyId, chunk.stackId, {
            ...draft,
            quantity: chunk.quantity,
            holdingDistribution: allocateHoldingDistribution(chunk.quantity)
          });
        }

        return updatedArmy;
      });
      return;
    }

    await runArmyMutation(() => transferSimulationArmyWeaponStackToArmy(simulationId, armyId, armyTransferStack.id, draft));
  };

  const submitGroupArmyTransfer = async (draft) => {
    if (!groupArmyTransferGroup) {
      setModalError('Grupa za prebacivanje u drugu vojsku nije izabrana.');
      return;
    }

    if (!draft.targetArmyId) {
      setModalError('Izaberite ciljnu vojsku.');
      return;
    }

    await runArmyMutation(() => transferSimulationArmyGroupToArmy(simulationId, armyId, groupArmyTransferGroup.id, draft));
  };

  return { submitArmyWeaponTransfer, submitGroupArmyTransfer };
}

export { resolveArmyCrossTransferHandlers };
