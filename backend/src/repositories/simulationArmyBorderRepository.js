import { run } from '../config/database.js';
import { applyBattleProgress } from '../../../shared/map/index.js';
import { listAreaCells } from '../../../shared/military/formationArea.js';
import { resolveOwnStates } from '../../../shared/movement/index.js';
import { listActiveMapBattleRows, mapBattleRow } from './simulationMapReadRepository.js';
import { loadMovementRelations } from './movement/movementRelationsRepository.js';
import { issueGroupOrder } from './movement/unitOrderRepository.js';
import { loadMovementMap } from './movement/unitPositionRepository.js';
import { runBatch } from './simulationArmyGroupBatchRepository.js';
import { resolveDescendantGroupIds } from './simulationArmyStructureGroupTree.js';
import { ensureArmyInSimulation, listArmyGroupRows } from './simulationArmyStructureShared.js';
import { listLockedGroupIds } from './simulationBattleEngagementRepository.js';

// Pomjerene granice između formacija (REQ-SW-1434): svi prostori i sva naređenja u jednoj transakciji. Ako jedno ne prođe,
// ne ostaje ništa od izmjene.
async function listStateCells(simulationId, stateId) {
  const context = await loadMovementMap(simulationId);
  if (!context) throw new Error('Simulacija nema mapu.');
  const { relations } = await loadMovementRelations(simulationId);
  const own = resolveOwnStates(relations, stateId);
  const battles = (await listActiveMapBattleRows(simulationId)).map(mapBattleRow);
  const holders = applyBattleProgress(context.map, battles);
  return new Set(context.map.landCells.map(Number).filter((_cell, local) => own.has(Number(holders[local]))));
}

const isRelated = (rows, left, right) => resolveDescendantGroupIds(rows, left).has(right) || resolveDescendantGroupIds(rows, right).has(left);

// Formacija drži samo teritoriju svoje države, a dvije formacije ne drže isto osim ako je jedna ispod druge.
function assertAreas(rows, areas, ownCells) {
  const byId = new Map(rows.map((row) => [Number(row.id), row]));
  const entries = areas.map(({ groupId, area }) => {
    const row = byId.get(groupId);
    if (!row) throw new Error('Grupa nije pronadjena u izabranoj vojsci.');
    if (row.group_type !== 'holding' || row.branch_kind || Number(row.is_default) === 1) throw new Error('Prostor se zadaje formaciji: brigadi, diviziji ili armiji.');
    const cells = listAreaCells(area);
    if (cells.some((cell) => !ownCells.has(cell))) throw new Error(`Prostor formacije "${row.name}" izlazi van teritorije drzave. Osvjezi kartu i pokusaj ponovo.`);
    return { groupId, name: row.name, area, cells: new Set(cells) };
  });
  entries.forEach((entry, index) => entries.slice(index + 1).forEach((other) => {
    if (isRelated(rows, entry.groupId, other.groupId)) return;
    if ([...entry.cells].some((cell) => other.cells.has(cell))) throw new Error(`Prostori formacija "${entry.name}" i "${other.name}" se preklapaju.`);
  }));
  return entries;
}

// Podredjene formacije gube raniji prostor kada se pomjeri granica njihove (REQ-SW-1377), osim ako je visa formacija u
// zahtjevu samo zato sto se pomjerila granica njene podredjene.
async function saveAreas(rows, entries) {
  const sent = new Set(entries.map((entry) => entry.groupId));
  for (const { groupId, area } of entries) {
    await run('UPDATE simulation_army_groups SET map_area = ? WHERE id = ?;', [JSON.stringify(area), groupId]);
    const below = [...resolveDescendantGroupIds(rows, groupId)];
    if (below.some((id) => sent.has(id))) continue;
    for (const id of below) await run('UPDATE simulation_army_groups SET map_area = NULL WHERE id = ?;', [id]);
  }
}

async function issueOrders({ simulationId, armyId, rows, orders }) {
  const byId = new Map(rows.map((row) => [Number(row.id), row]));
  const engaged = orders.length ? await listLockedGroupIds(orders.map((order) => order.groupId)) : new Set();
  for (const { groupId, ...order } of orders) {
    const row = byId.get(groupId);
    if (!row || row.group_type !== 'unit') throw new Error('Naredjenje uz granicu ide samo jedinici ove vojske.');
    if (engaged.has(groupId)) throw new Error(`Jedinica "${row.name}" je u bici i ne moze promijeniti mjesto.`);
    let skipped;
    try {
      skipped = await issueGroupOrder(simulationId, armyId, groupId, order, { issuedBy: 'player', isNested: true });
    } catch (error) {
      throw new Error(`Jedinica "${row.name}" ne moze na svoje mjesto: ${error.message}`);
    }
    if (skipped.reserve || skipped.forced || skipped.air || skipped.noPath) throw new Error(`Jedinica "${row.name}" ne moze na svoje mjesto.`);
  }
}

// areas: [{ groupId, area: { cells } }], orders: [{ groupId, type, targetCityId | targetCell }].
async function moveSimulationArmyBorders(simulationId, armyId, { areas, orders }) {
  return runBatch(simulationId, armyId, async () => {
    const army = await ensureArmyInSimulation(simulationId, armyId);
    const rows = await listArmyGroupRows(simulationId, armyId);
    const entries = assertAreas(rows, areas, await listStateCells(simulationId, army.state_id));
    await saveAreas(rows, entries);
    await issueOrders({ simulationId, armyId, rows, orders });
    return { applied: orders.length, skipped: 0 };
  });
}

export { moveSimulationArmyBorders };
