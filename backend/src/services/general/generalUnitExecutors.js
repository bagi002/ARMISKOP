import { isSameGeneralOrder } from '../../../../shared/military/index.js';
import { issueGroupOrder } from '../../repositories/movement/unitOrderRepository.js';
import { setSimulationArmyGroupFormation } from '../../repositories/simulationArmyFormationRepository.js';
import { mergeArmyUnits } from '../../repositories/general/generalUnitMergeRepository.js';
import { splitArmyUnit } from '../../repositories/general/generalUnitSplitRepository.js';
import { applyBranchActions } from './generalBranchExecutor.js';
import { attachToHolding, dissolveHolding, groupIntoHolding, newestGroupId } from './generalHierarchyExecutors.js';
import { attempt } from './generalReport.js';

// Izvrsioci generala za mapu i strukturu (REQ-SW-392..394, REQ-SW-396, REQ-SW-398, REQ-SW-517).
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

const REORGANIZE_HANDLERS = Object.freeze({
  merge: (simulationId, armyId, action) => mergeArmyUnits(simulationId, armyId, action.keepId, action.mergeId),
  split: (simulationId, armyId, action) => splitArmyUnit(simulationId, armyId, action.groupId),
  dissolve: (simulationId, armyId, action) => dissolveHolding(simulationId, armyId, action.groupId, { allowMany: action.spread === true }),
  attach: (simulationId, armyId, action) => attachToHolding(simulationId, armyId, action.groupId, action.parentGroupId),
  group: (simulationId, armyId, action) => groupIntoHolding(simulationId, armyId, action.memberIds, action.parentGroupId ?? null)
});

async function executeReorganize({ simulationId, armyId, plan, report }) {
  // branch_create / branch_assign iz planBranches (nove jedinice na vrhu poslije regrutacije, REQ-SW-531).
  await applyBranchActions(simulationId, armyId, plan.actions, report);
  for (const action of plan.actions) {
    const handler = REORGANIZE_HANDLERS[action.kind];
    if (handler) await attempt(report, action.reason, () => handler(simulationId, armyId, action));
  }
}

export { executeMoveFight, executeReorganize, executeReserveMoves, newestGroupId };
