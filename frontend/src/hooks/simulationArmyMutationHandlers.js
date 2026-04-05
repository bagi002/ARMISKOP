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
import { createHoldingDistributionAllocator, resolveStackSplitPlan } from '../utils/holdingAggregatedStackActions';

const MODERNIZATION_PRICE_FACTOR = 0.3;

function resolveArmyMutationHandlers({
  simulationId,
  armyId,
  army,
  simulation,
  groupModal,
  transferStack,
  modernizeStack,
  retireStack,
  setModalError,
  runArmyMutation
}) {
  const isHoldingAggregateStack = (stack) =>
    Boolean(stack?.isHoldingAggregated) && Array.isArray(stack?.sourceStacks) && stack.sourceStacks.length > 0;

  const resolveArmyOwnerBudget = () => {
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
  };

  const runAggregatedMutation = async (stack, quantity, runnerByChunk) => {
    const splitPlan = resolveStackSplitPlan(stack.sourceStacks, quantity);
    let updatedArmy = null;

    for (const chunk of splitPlan) {
      updatedArmy = await runnerByChunk(chunk);
    }

    return updatedArmy;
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

    if (isHoldingAggregateStack(transferStack)) {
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

    if (isHoldingAggregateStack(modernizeStack)) {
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
      const availableBudget = resolveArmyOwnerBudget();

      if (modernizationCost > availableBudget) {
        setModalError('Drzava nema dovoljno budzeta za modernizaciju ovog naoruzanja.');
        return;
      }

      await runArmyMutation(
        async () => {
          let updatedArmy = null;

          for (const chunk of splitPlan) {
            updatedArmy = await modernizeSimulationArmyWeaponStack(simulationId, armyId, chunk.stackId, {
              ...draft,
              quantity: chunk.quantity
            });
          }

          return updatedArmy;
        },
        {
          refreshSimulation: true
        }
      );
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

    if (isHoldingAggregateStack(retireStack)) {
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

  return { deleteGroup, submitGroup, submitModernize, submitRetire, submitTransfer, submitWeaponStack };
}

export { resolveArmyMutationHandlers };
