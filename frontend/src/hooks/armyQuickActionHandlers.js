import {
  consolidateSimulationArmyWeapons,
  pullSimulationArmyGroupFromLessElite,
  refillSimulationArmyGroup,
  resortSimulationArmyByElite,
  setSimulationArmyGroupEliteLevel,
  transferSimulationArmyWeaponStack,
  upgradeSimulationArmyGroupFromReserve
} from '../api/armyStructureApi';
import { resolveEliteLabel } from '../../../shared/weapons/unitElitePolicy.js';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { describeConsolidation, describeEliteLevel, describeElitePull, describeEliteResort, describeRefill, describeReserveSend, describeUpgrade } from '../utils/armyNoticeUi';
import { resolveReserveTransferPlan } from '../utils/armyQuickTransferUi';

const QUICK_ACTION_OPTIONS = Object.freeze({ closeModals: false, useModalError: false });

// Cvorovi nad kojima se akcija izvrsava: izabrani cvor, a za cijelu vojsku sve korenske grupe osim Rezerve.
function resolveActionGroups(army, node) {
  if (!node.isArmyRoot) return [node];
  return (army?.groups ?? []).filter((group) => group.parentGroupId === null && !group.isDefault);
}

// Brze akcije bez modala: popuna i modernizacija iz Rezerve i slanje reda naoruzanja u Rezervu
// (REQ-SW-323, REQ-SW-478, REQ-SW-483, REQ-SW-484). Koriste postojece API pozive, jedan za drugim.
function resolveArmyQuickActionHandlers({ simulationId, armyId, army, runArmyMutation }) {
  const runForNode = (node, request, successMessage) => {
    const groups = resolveActionGroups(army, node);
    return runArmyMutation(
      async () => {
        let updatedArmy = army;
        for (const group of groups) {
          updatedArmy = await request(simulationId, armyId, group.id);
        }
        return updatedArmy;
      },
      { ...QUICK_ACTION_OPTIONS, successMessage, refetchOnError: groups.length > 1 }
    );
  };

  const refillNode = (node, category = null) =>
    runForNode(node, (...target) => refillSimulationArmyGroup(...target, category), describeRefill(resolveArmyGroupDisplayName(node)));

  const upgradeNode = (node, category = null) =>
    runForNode(node, (...target) => upgradeSimulationArmyGroupFromReserve(...target, category), describeUpgrade(node, resolveArmyGroupDisplayName(node)));

  // Cijela vojska: jedan poziv sa globalnim redoslijedom po elitnosti (ne grupa po grupa), jedinica/holding: njegovo podstablo.
  const pullNodeFromLessElite = (node) => (node.isArmyRoot
    ? runArmyMutation(
      () => resortSimulationArmyByElite(simulationId, armyId),
      { ...QUICK_ACTION_OPTIONS, successMessage: describeEliteResort }
    )
    : runForNode(node, pullSimulationArmyGroupFromLessElite, describeElitePull(node, resolveArmyGroupDisplayName(node))));

  // Cijela vojska se grupise jednim pozivom (jedinice se mijenjaju komade medju svim korijenskim grupama).
  const consolidateNode = (node) =>
    runArmyMutation(
      () => consolidateSimulationArmyWeapons(simulationId, armyId, node.isArmyRoot ? null : node.id),
      { ...QUICK_ACTION_OPTIONS, successMessage: describeConsolidation(node, resolveArmyGroupDisplayName(node)) }
    );

  const setGroupEliteLevel = (group, eliteLevel) =>
    runArmyMutation(
      () => setSimulationArmyGroupEliteLevel(simulationId, armyId, group.id, eliteLevel),
      { ...QUICK_ACTION_OPTIONS, successMessage: describeEliteLevel(resolveArmyGroupDisplayName(group), resolveEliteLabel(eliteLevel)) }
    );

  const sendStackToReserve = (stack) => {
    const reserveGroupId = army?.defaultGroupId ?? null;
    const plan = resolveReserveTransferPlan(stack, reserveGroupId);
    const quantity = plan.reduce((sum, chunk) => sum + chunk.quantity, 0);
    if (!reserveGroupId || quantity <= 0) return Promise.resolve();

    return runArmyMutation(
      async () => {
        let updatedArmy = army;
        for (const chunk of plan) {
          updatedArmy = await transferSimulationArmyWeaponStack(simulationId, armyId, chunk.stackId, {
            targetGroupId: reserveGroupId,
            quantity: chunk.quantity
          });
        }
        return updatedArmy;
      },
      { ...QUICK_ACTION_OPTIONS, successMessage: describeReserveSend(stack.name, quantity), refetchOnError: plan.length > 1 }
    );
  };

  return { consolidateNode, pullNodeFromLessElite, refillNode, sendStackToReserve, setGroupEliteLevel, upgradeNode };
}

export { resolveArmyQuickActionHandlers };
