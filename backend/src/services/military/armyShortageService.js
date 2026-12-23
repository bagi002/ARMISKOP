import { resolveArmyShortage } from '../../../../shared/military/armyShortagePolicy.js';
import { all } from '../../config/database.js';
import { buildArmyGroupTree } from '../../models/armyStructureModel.js';
import { armyCategoryCountKeyByValue, armyCategoryLabelByValue } from '../../models/armyWeaponStackModel.js';
import { listArmyGroupRows, listArmyWeaponStackRows } from '../../repositories/simulationArmyStructureShared.js';
import { listContracts } from '../../repositories/simulationProcurementContractRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadStateOrThrow } from '../simulationStateEconomyService.js';

const ARMY_CATEGORIES = Object.entries(armyCategoryCountKeyByValue).map(([value, key]) => ({ value, key, label: armyCategoryLabelByValue[value] ?? value }));
const OPEN_CONTRACTS = ['active', 'paused_payment', 'paused_delivery'];
const OPEN_BATCHES = new Set(['pending', 'ready']);

async function loadIncoming(simulationId, armyId) {
  const counts = {};
  for (const contract of await listContracts(simulationId, { armyId, statuses: OPEN_CONTRACTS })) {
    const key = armyCategoryCountKeyByValue[contract.category];
    for (const batch of contract.batches.filter((entry) => OPEN_BATCHES.has(entry.status))) counts[key] = (counts[key] ?? 0) + batch.quantity;
  }
  return counts;
}

// Manjak opreme po vojsci (REQ-SW-1401, REQ-SW-1411): isti račun za spisak „Za ovaj potez“ i Pregled Odbrane.
async function loadArmyShortages(simulationId, stateIds) {
  if (!stateIds.length) return [];
  const armies = await all(
    `SELECT id, name, state_id FROM simulation_armies WHERE simulation_id = ? AND state_id IN (${stateIds.map(() => '?').join(', ')}) ORDER BY id;`,
    [simulationId, ...stateIds]
  );
  return Promise.all(armies.map(async (army) => {
    const [groupRows, stackRows, incoming] = await Promise.all([
      listArmyGroupRows(simulationId, army.id), listArmyWeaponStackRows(simulationId, army.id), loadIncoming(simulationId, army.id)
    ]);
    const rows = resolveArmyShortage(buildArmyGroupTree(groupRows, stackRows).groups, ARMY_CATEGORIES, incoming);
    return { armyId: Number(army.id), name: army.name, stateId: Number(army.state_id), rows };
  }));
}

async function getStateArmyShortagesRecord(simulationIdValue, stateIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const state = await loadStateOrThrow(simulation.id, stateIdValue);
  return { armies: await loadArmyShortages(simulation.id, [state.id]) };
}

export { getStateArmyShortagesRecord, loadArmyShortages };
