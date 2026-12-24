import { all, run } from '../config/database.js';
import { hexDistance, isBaseBound, isWithinKm } from '../../../shared/movement/index.js';
import { loadBattleRules } from './contactBattles/battleRulesRepository.js';
import { loadMovementRelations } from './movement/movementRelationsRepository.js';
import { issueGroupOrder } from './movement/unitOrderRepository.js';
import { ensureUnitPositions, loadMovementMap } from './movement/unitPositionRepository.js';

// Ulazak u rezervni sastav sa bilo kog mjesta (REQ-SW-494): jedinica u radijusu grada staje odmah,
// a jedinica van grada dobija naredjenje ka najblizem gradu svoje drzave (kopnena "Garnizon",
// avijacija "Premjesti u bazu"). Naredjenje nosi formationMarch, pa ga kretanje izvrsava i u zoni
// rezervnog sastava, bez borbe i zauzimanja, a igrac ga ne moze promijeniti.
const MAX_CITY_ATTEMPTS = 6;

function collectSubtreeUnits(groupRows, groupId) {
  const childrenOf = (id) => groupRows.filter((row) => Number(row.parent_group_id) === id);
  const units = [];
  const visit = (row) => (row.group_type === 'unit' ? units.push(row) : childrenOf(Number(row.id)).forEach(visit));
  visit(groupRows.find((row) => Number(row.id) === Number(groupId)));
  return units;
}

async function loadCityContext(simulationId, armyStateId) {
  const context = await loadMovementMap(simulationId);
  if (!context) return null;
  const { relations } = await loadMovementRelations(simulationId);
  await ensureUnitPositions(simulationId, relations);
  const own = new Set((relations.ownStates[String(armyStateId)] ?? [armyStateId]).map(Number));
  const cities = (await all('SELECT id, map_cell FROM simulation_cities WHERE simulation_id = ?;', [simulationId]))
    .map((row) => ({ id: Number(row.id), cell: Number(row.map_cell) }));
  const ownCities = cities.filter((city) => own.has(Number(context.holderByCell.get(city.cell))));
  const { cityRadiusKm } = await loadBattleRules(simulationId);
  const isInCity = (cell) => cities.some((city) => city.cell === cell || isWithinKm(context.grid, city.cell, cell, cityRadiusKm));
  return { context, ownCities, isInCity };
}

async function marchToNearestCity(simulationId, armyId, unit, cityContext) {
  const { context, ownCities } = cityContext;
  const cell = Number(unit.map_cell);
  const ranked = [...ownCities].sort((left, right) => hexDistance(context.grid, cell, left.cell) - hexDistance(context.grid, cell, right.cell));
  const type = isBaseBound(unit.unit_type) ? 'rebase' : 'garrison';
  let lastError = null;
  for (const city of ranked.slice(0, MAX_CITY_ATTEMPTS)) {
    try {
      await issueGroupOrder(simulationId, armyId, Number(unit.id), { type, targetCityId: city.id }, { orderExtra: { formationMarch: true } });
      return;
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(`"${unit.name}" ne može do grada svoje države${lastError ? `: ${lastError.message}` : '.'}`);
}

// Vraca id-jeve jedinica koje su vec u gradu (njima se brise naredjenje); ostale krecu ka gradu.
async function sendSubtreeToCities(simulationId, armyId, armyStateId, groupRows, groupId) {
  const units = collectSubtreeUnits(groupRows, groupId);
  const placed = units.filter((row) => row.map_cell !== null && row.map_cell !== undefined);
  const cityContext = placed.length ? await loadCityContext(simulationId, armyStateId) : null;
  if (!cityContext) return units.map((row) => Number(row.id));
  const outside = placed.filter((row) => !cityContext.isInCity(Number(row.map_cell)));
  for (const unit of outside) await marchToNearestCity(simulationId, armyId, unit, cityContext);
  const outsideIds = new Set(outside.map((row) => Number(row.id)));
  return units.map((row) => Number(row.id)).filter((id) => !outsideIds.has(id));
}

async function clearUnitOrders(unitIds) {
  for (const unitId of unitIds) await run('UPDATE simulation_army_groups SET map_order = NULL, move_progress = 0 WHERE id = ?;', [unitId]);
}

export { clearUnitOrders, sendSubtreeToCities };
