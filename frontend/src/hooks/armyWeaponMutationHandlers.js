import {
  modernizeSimulationArmyWeaponStack,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack
} from '../api/armyStructureApi';
import { validateModernizeDraft, validateRetireDraft, validateTransferDraft } from '../utils/simulationArmyDetailsUi';
import { createHoldingDistributionAllocator, resolveStackSplitPlan } from '../utils/holdingAggregatedStackActions';

const MODERNIZATION_PRICE_FACTOR = 0.3;

function isAggregatedStack(stack) {
  return Boolean(stack?.isHoldingAggregated) && Array.isArray(stack?.sourceStacks) && stack.sourceStacks.length > 0;
}

function resolveArmyOwnerBudget(army, simulation) {
  const armyStateId = Number(army?.stateId);

  if (!Number.isInteger(armyStateId) || armyStateId <= 0) {
    return 0;
  }

  const ownerState = simulation?.states?.find((state) => Number(state.id) === armyStateId) ?? null;

  if (!ownerState) {
    return 0;
  }

  const value = Number(ownerState.startingBudgetEur ?? ownerState.startingBudget ?? 0);
  return Number.isFinite(value) ? value : 0;
}

function resolveArmyWeaponMutationHandlers({
  simulationId,
  armyId,
  army,
  simulation,
  transferStack,
  modernizeStack,
  retireStack,
  setModalError,
  runArmyMutation,
  refreshModernizationPresets
}) {
  const runAggregatedMutation = async (stack, quantity, runnerByChunk) => {
    const splitPlan = resolveStackSplitPlan(stack.sourceStacks, quantity);
    let updatedArmy = null;

    for (const chunk of splitPlan) {
      updatedArmy = await runnerByChunk(chunk);
    }

    return updatedArmy;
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

    if (isAggregatedStack(transferStack)) {
      const excludedGroupIds = new Set([Number(draft.targetGroupId)]);
      const transferPlan = resolveStackSplitPlan(transferStack.sourceStacks, Number(draft.quantity), excludedGroupIds);
      const allocateHoldingDistribution = createHoldingDistributionAllocator(draft.holdingDistribution);

      await runArmyMutation(async () => {
        let updatedArmy = null;

        for (const chunk of transferPlan) {
          const chunkHoldingDistribution = allocateHoldingDistribution(chunk.quantity);

          updatedArmy = await transferSimulationArmyWeaponStack(simulationId, armyId, chunk.stackId, {
            ...draft,
            quantity: chunk.quantity,
            holdingDistribution: chunkHoldingDistribution
          });
        }

        return updatedArmy;
      });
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

    if (isAggregatedStack(modernizeStack)) {
      let splitPlan = [];

      try {
        splitPlan = resolveStackSplitPlan(modernizeStack.sourceStacks, Number(draft.quantity));
      } catch (splitError) {
        setModalError(splitError.message);
        return;
      }

      const modernizationCost = splitPlan.reduce(
        (sum, chunk) => sum + Number(chunk.unitPrice ?? 0) * MODERNIZATION_PRICE_FACTOR * Number(chunk.quantity ?? 0),
        0
      );

      if (modernizationCost > resolveArmyOwnerBudget(army, simulation)) {
        setModalError('Drzava nema dovoljno budzeta za modernizaciju ovog naoruzanja.');
        return;
      }

      await runArmyMutation(
        () =>
          runAggregatedMutation(modernizeStack, Number(draft.quantity), (chunk) =>
            modernizeSimulationArmyWeaponStack(simulationId, armyId, chunk.stackId, {
              ...draft,
              quantity: chunk.quantity
            })
          ),
        {
          refreshSimulation: true
        }
      );
      await refreshModernizationPresets?.();
      return;
    }

    await runArmyMutation(() => modernizeSimulationArmyWeaponStack(simulationId, armyId, modernizeStack.id, draft), {
      refreshSimulation: true
    });
    await refreshModernizationPresets?.();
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

    if (isAggregatedStack(retireStack)) {
      await runArmyMutation(() =>
        runAggregatedMutation(retireStack, Number(draft.quantity), (chunk) =>
          retireSimulationArmyWeaponStack(simulationId, armyId, chunk.stackId, {
            quantity: chunk.quantity
          })
        )
      );
      return;
    }

    await runArmyMutation(() => retireSimulationArmyWeaponStack(simulationId, armyId, retireStack.id, draft));
  };

  return { submitModernize, submitRetire, submitTransfer };
}

export { resolveArmyWeaponMutationHandlers };
