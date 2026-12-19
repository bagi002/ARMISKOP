import {
  transferSimulationArmyGroupToArmy,
  transferSimulationArmyWeaponStacksToArmy,
  transferSimulationArmyWeaponStackToArmy
} from '../api/armyCrossTransferApi';
import { isAggregatedStack, resolveStackSplitPlan } from '../utils/holdingAggregatedStackActions';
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
      setModalError('Količina za prebacivanje je veća od dostupne količine u stack-u.');
      return;
    }

    const successMessage = `U drugu vojsku prebačeno ${Number(draft.quantity).toLocaleString('sr-RS')} kom "${armyTransferStack.name}".`;

    if (isAggregatedStack(armyTransferStack)) {
      let transferPlan = [];

      try {
        transferPlan = resolveStackSplitPlan(armyTransferStack.sourceStacks, Number(draft.quantity));
      } catch (splitError) {
        setModalError(splitError.message);
        return;
      }

      await runArmyMutation(
        () => transferSimulationArmyWeaponStacksToArmy(simulationId, armyId, {
          ...draft,
          transfers: transferPlan.map((chunk) => ({
            stackId: chunk.stackId,
            quantity: chunk.quantity
          }))
        }),
        { successMessage }
      );
      return;
    }

    await runArmyMutation(() => transferSimulationArmyWeaponStackToArmy(simulationId, armyId, armyTransferStack.id, draft), { successMessage });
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

    await runArmyMutation(() => transferSimulationArmyGroupToArmy(simulationId, armyId, groupArmyTransferGroup.id, draft), {
      successMessage: 'Čvor je prebačen u drugu vojsku.'
    });
  };

  return { submitArmyWeaponTransfer, submitGroupArmyTransfer };
}

export { resolveArmyCrossTransferHandlers };
