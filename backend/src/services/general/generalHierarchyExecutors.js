import { all } from '../../config/database.js';
import { createSimulationArmyGroup, deleteSimulationArmyGroup, updateSimulationArmyGroup } from '../../repositories/simulationArmyStructureGroupRepository.js';

// Izvrsioci rasta hijerarhije (REQ-SW-517): nova formacija, pripajanje i rasformiranje.
async function newestGroupId(armyId, groupType) {
  const [row] = await all('SELECT MAX(id) AS id FROM simulation_army_groups WHERE army_id = ? AND group_type = ?;', [armyId, groupType]);
  return Number(row?.id) || null;
}

async function groupIntoHolding(simulationId, armyId, memberIds, parentGroupId = null) {
  await createSimulationArmyGroup(simulationId, armyId, { type: 'holding', parentGroupId, nameIsAuto: true });
  const holdingId = await newestGroupId(armyId, 'holding');
  try {
    for (const memberId of memberIds) await updateSimulationArmyGroup(simulationId, armyId, memberId, { parentGroupId: holdingId });
  } catch (error) {
    const [left] = await all('SELECT COUNT(*) AS count FROM simulation_army_groups WHERE parent_group_id = ?;', [holdingId]);
    if (Number(left?.count) === 0) await deleteSimulationArmyGroup(simulationId, armyId, holdingId).catch(() => null);
    throw error;
  }
}

async function attachToHolding(simulationId, armyId, groupId, parentGroupId) {
  await updateSimulationArmyGroup(simulationId, armyId, groupId, { parentGroupId });
}

// Stanje se cita iz baze, jer rasformiranje nize formacije u istom potezu mijenja djecu vise.
// allowMany: teritorijalno rasformiranje razbacane formacije u miru (REQ-SW-811) sa vise podjedinica.
async function dissolveHolding(simulationId, armyId, holdingId, { allowMany = false } = {}) {
  const [holding] = await all('SELECT parent_group_id FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND id = ?;', [simulationId, armyId, holdingId]);
  if (!holding) throw new Error('Formacija više ne postoji.');
  const children = await all('SELECT id FROM simulation_army_groups WHERE simulation_id = ? AND army_id = ? AND parent_group_id = ?;', [simulationId, armyId, holdingId]);
  if (children.length > 1 && !allowMany) throw new Error('Formacija ima više podjedinica.');
  const parentGroupId = holding.parent_group_id === null ? null : Number(holding.parent_group_id);
  for (const child of children) await updateSimulationArmyGroup(simulationId, armyId, Number(child.id), { parentGroupId });
  await deleteSimulationArmyGroup(simulationId, armyId, holdingId);
}

export { attachToHolding, dissolveHolding, groupIntoHolding, newestGroupId };
