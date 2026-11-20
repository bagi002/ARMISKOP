import { all } from '../../config/database.js';
import { planBranches } from '../../../../shared/military/index.js';
import { createSimulationArmyGroup, updateSimulationArmyGroup } from '../../repositories/simulationArmyStructureGroupRepository.js';
import { loadGeneralArmy } from '../../repositories/general/generalArmyRepository.js';
import { attempt, createGeneralReport, finalizeReport } from './generalReport.js';

// Obavezni vidovi vojske (REQ-SW-470, REQ-SW-531): general pravi KoV i RV i PVO i premjesta grupe
// sa vrha vojske u njihov vid (i poslije regrutacije / u reorganizaciji).
async function findBranchIds(simulationId, armyId) {
  const rows = await all(
    'SELECT id, branch_kind FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND branch_kind IS NOT NULL ORDER BY id ASC;',
    [simulationId, armyId]
  );
  const byKind = new Map();
  rows.forEach((row) => {
    if (!byKind.has(row.branch_kind)) byKind.set(row.branch_kind, Number(row.id));
  });
  return byKind;
}

async function applyBranchActions(simulationId, armyId, actions, report) {
  const branchActions = actions.filter((entry) => entry.kind === 'branch_create' || entry.kind === 'branch_assign');
  if (!branchActions.length) return;
  for (const action of branchActions.filter((entry) => entry.kind === 'branch_create')) {
    await attempt(report, action.reason, () => createSimulationArmyGroup(simulationId, armyId, {
      type: 'holding', parentGroupId: null, name: action.name, nameIsAuto: false, branchKind: action.branchKind
    }));
  }
  const branchIds = await findBranchIds(simulationId, armyId);
  for (const action of branchActions.filter((entry) => entry.kind === 'branch_assign')) {
    const parentGroupId = branchIds.get(action.branchKind);
    if (!parentGroupId) continue;
    await attempt(report, action.reason, () => updateSimulationArmyGroup(simulationId, armyId, action.groupId, { parentGroupId }));
  }
}

async function enforceArmyBranches(simulationId, armyId) {
  const army = await loadGeneralArmy(simulationId, armyId, new Map());
  const actions = planBranches(army);
  if (!actions.length) return null;
  const report = createGeneralReport(0);
  await applyBranchActions(simulationId, armyId, actions, report);
  return finalizeReport(report, []);
}

export { applyBranchActions, enforceArmyBranches, findBranchIds };
