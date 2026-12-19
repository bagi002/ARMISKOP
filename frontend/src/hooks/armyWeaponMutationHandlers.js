import { resolveModernizationCost } from '../utils/weaponModernizationCostUi';
import {
  modernizeSimulationArmyWeaponStack,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack
} from '../api/armyStructureApi';
import { validateModernizeDraft, validateRetireDraft, validateTransferDraft } from '../utils/simulationArmyDetailsUi';
import { resolveArmyBudgetOwner } from '../utils/armyBudgetOwnerUi';
import { sellSimulationArmyWeaponStack } from '../api/armyWeaponSaleApi';
import { validateSaleDraft } from '../utils/armyWeaponSaleUi';
import { createHoldingDistributionAllocator, isAggregatedStack, resolveStackSplitPlan } from '../utils/holdingAggregatedStackActions';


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
      setModalError('Količina za prebacivanje je veća od dostupne količine u stack-u.');
      return;
    }

    const successMessage = `Prebačeno ${Number(draft.quantity).toLocaleString('sr-RS')} kom "${transferStack.name}".`;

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
      }, { successMessage, refetchOnError: true });
      return;
    }

    await runArmyMutation(() => transferSimulationArmyWeaponStack(simulationId, armyId, transferStack.id, draft), { successMessage });
  };

  const submitModernize = async (draft) => {
    const validationError = validateModernizeDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    if (!modernizeStack || Number(draft.quantity) > Number(modernizeStack.quantity)) {
      setModalError('Količina za modernizaciju je veća od dostupne količine u stack-u.');
      return;
    }
    if (Number(modernizeStack.modernizationLevel ?? 0) >= 3) {
      setModalError('Izabrani stack je već dostigao maksimalni nivo modernizacije (3).');
      return;
    }

    if (isAggregatedStack(modernizeStack)) {
      let modernizationCost;
      try {
        modernizationCost = resolveModernizationCost(modernizeStack, Number(draft.quantity));
      } catch (error) {
        setModalError(error.message);
        return;
      }

      if (modernizationCost > resolveArmyBudgetOwner(simulation, army).budget) {
        setModalError('Država nema dovoljno budžeta za modernizaciju ovog naoružanja.');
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
        { refreshSimulation: true, refetchOnError: true, successMessage: `Modernizovano ${Number(draft.quantity).toLocaleString('sr-RS')} kom: "${draft.name}".` }
      );
      await refreshModernizationPresets?.();
      return;
    }

    await runArmyMutation(() => modernizeSimulationArmyWeaponStack(simulationId, armyId, modernizeStack.id, draft), {
      refreshSimulation: true,
      successMessage: `Modernizovano ${Number(draft.quantity).toLocaleString('sr-RS')} kom: "${draft.name}".`
    });
    await refreshModernizationPresets?.();
  };

  const submitSale = async (draft) => {
    const validationError = validateSaleDraft(draft, retireStack);
    if (validationError) {
      setModalError(validationError);
      return;
    }

    const sell = (stackId, quantity) => sellSimulationArmyWeaponStack(simulationId, armyId, stackId, { ...draft, buyerType: draft.mode, quantity });
    const runner = isAggregatedStack(retireStack)
      ? () => runAggregatedMutation(retireStack, Number(draft.quantity), (chunk) => sell(chunk.stackId, chunk.quantity))
      : () => sell(retireStack.id, Number(draft.quantity));

    await runArmyMutation(runner, {
      refreshSimulation: true,
      refetchOnError: true,
      successMessage: `Prodato ${Number(draft.quantity).toLocaleString('sr-RS')} kom "${retireStack.name}".`
    });
  };

  const submitRetire = async (draft) => {
    if (draft.mode === 'third_party' || draft.mode === 'state') {
      await submitSale(draft);
      return;
    }

    const validationError = validateRetireDraft(draft);
    if (validationError) {
      setModalError(validationError);
      return;
    }
    if (!retireStack || Number(draft.quantity) > Number(retireStack.quantity)) {
      setModalError('Količina za povlačenje je veća od dostupne količine u stack-u.');
      return;
    }

    const successMessage = `Povučeno iz upotrebe ${Number(draft.quantity).toLocaleString('sr-RS')} kom "${retireStack.name}".`;

    if (isAggregatedStack(retireStack)) {
      await runArmyMutation(
        () =>
          runAggregatedMutation(retireStack, Number(draft.quantity), (chunk) =>
            retireSimulationArmyWeaponStack(simulationId, armyId, chunk.stackId, { quantity: chunk.quantity })
          ),
        { successMessage, refetchOnError: true }
      );
      return;
    }

    await runArmyMutation(() => retireSimulationArmyWeaponStack(simulationId, armyId, retireStack.id, draft), { successMessage });
  };

  return { submitModernize, submitRetire, submitTransfer };
}

export { resolveArmyWeaponMutationHandlers };
