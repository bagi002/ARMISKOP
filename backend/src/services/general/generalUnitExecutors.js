import { all } from '../../config/database.js';
import { isSameGeneralOrder } from '../../../../shared/military/index.js';
import { issueGroupOrder } from '../../repositories/movement/unitOrderRepository.js';
import { setSimulationArmyGroupFormation } from '../../repositories/simulationArmyFormationRepository.js';
import { createSimulationArmyGroup, deleteSimulationArmyGroup, updateSimulationArmyGroup } from '../../repositories/simulationArmyStructureGroupRepository.js';
import { convertSimulationArmyGroupType } from '../../repositories/simulationArmyStructureGroupConversionRepository.js';
import { mergeArmyUnits } from '../../repositories/general/generalUnitMergeRepository.js';
import { attempt } from './generalReport.js';

// Izvrsioci generala za mapu i strukturu (REQ-SW-392..394, REQ-SW-396, REQ-SW-398).
async function executeMoveFight({ simulationId, armyId, context, plan, report }) {
  for (const action of plan.actions) {
    const units = context.world.armyUnits.filter((unit) => action.unitIds.includes(unit.id));
    if (isSameGeneralOrder(units, action.payload)) {
      report.unchanged += 1;
      continue;
    }
    await attempt(report, action.reason, () => issueGroupOrder(simulationId, armyId, action.groupId, action.payload, { issuedBy: 'general' }));
  }
}

async function executeReserveMoves({ simulationId, armyId, plan, report }) {
  for (const action of plan.actions) {
    const formationAction = action.kind === 'reserve' ? 'reserve' : 'activate';
    await attempt(report, action.reason, () => setSimulationArmyGroupFormation(simulationId, armyId, action.groupId, { action: formationAction }));
  }
}

// Polovina po kategoriji (ne po steku), da nijedna nova jedinica ne predje maksimum tablice (REQ-SW-458).
function splitStacks(own) {
  const firstLeft = new Map();
  own.forEach((stack) => firstLeft.set(stack.category, (firstLeft.get(stack.category) ?? 0) + stack.quantity));
  firstLeft.forEach((total, category) => firstLeft.set(category, Math.floor(total / 2)));
  const halves = [[], []];
  own.forEach((stack) => {
    const first = Math.min(stack.quantity, firstLeft.get(stack.category));
    firstLeft.set(stack.category, firstLeft.get(stack.category) - first);
    if (first > 0) halves[0].push({ stackId: stack.id, quantity: first });
    if (stack.quantity - first > 0) halves[1].push({ stackId: stack.id, quantity: stack.quantity - first });
  });
  return halves;
}

function splitPayload(group, stacks) {
  const first = Math.floor(group.personnel / 2);
  const halves = [first, group.personnel - first];
  const stackHalves = splitStacks(stacks.filter((stack) => stack.groupId === group.id));
  return {
    targetType: 'holding',
    units: halves.map((personnel, index) => ({ unitType: group.unitType, personnel, nameIsAuto: true, stacks: stackHalves[index] }))
  };
}

async function newestGroupId(armyId, groupType) {
  const [row] = await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ? AND group_type = ?;', [armyId, groupType]);
  return Number(row?.id) || null;
}

async function groupIntoHolding(simulationId, armyId, unitIds, parentGroupId = null) {
  await createSimulationArmyGroup(simulationId, armyId, { type: 'holding', parentGroupId, nameIsAuto: true });
  const holdingId = await newestGroupId(armyId, 'holding');
  try {
    for (const unitId of unitIds) await updateSimulationArmyGroup(simulationId, armyId, unitId, { parentGroupId: holdingId });
  } catch (error) {
    const [left] = await all('SELECT COUNT(*) AS count FROM simulation_army_groups WHERE parent_group_id = ?;', [holdingId]);
    if (Number(left?.count) === 0) await deleteSimulationArmyGroup(simulationId, armyId, holdingId).catch(() => null);
    throw error;
  }
}

async function executeReorganize({ simulationId, armyId, context, plan, report }) {
  const groupById = new Map(context.army.groups.map((group) => [group.id, group]));
  for (const action of plan.actions) {
    if (action.kind === 'merge') {
      await attempt(report, action.reason, () => mergeArmyUnits(simulationId, armyId, action.keepId, action.mergeId));
    } else if (action.kind === 'split') {
      const group = groupById.get(action.groupId);
      await attempt(report, action.reason, () => convertSimulationArmyGroupType(simulationId, armyId, action.groupId, splitPayload(group, context.army.stacks)));
    } else if (action.kind === 'group') {
      await attempt(report, action.reason, () => groupIntoHolding(simulationId, armyId, action.unitIds, action.parentGroupId ?? null));
    }
  }
}

export { executeMoveFight, executeReorganize, executeReserveMoves, newestGroupId };
