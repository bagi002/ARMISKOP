import { all } from '../../config/database.js';
import { createHexGrid } from '../../../../shared/map/index.js';
import { isWithinKm } from '../../../../shared/movement/index.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { loadBattleRules } from './battleRulesRepository.js';

// Garnizon u gradu (REQ-SW-354): jedinica sa naredjenjem "Garnizon" u radijusu grada ima vecu odbranu.
function parseOrderType(value) {
  try {
    return JSON.parse(value ?? 'null')?.type ?? null;
  } catch {
    return null;
  }
}

async function listGarrisonGroupIds(simulationId, groupIds, rules) {
  if (!groupIds.length) return new Set();
  const map = await findSimulationMap(simulationId);
  if (!map) return new Set();
  const grid = createHexGrid(map.cols, map.rows);
  const [groups, cities] = await Promise.all([
    all(`SELECT id, map_cell, map_order FROM simulation_army_groups WHERE id IN (${groupIds.map(() => '?').join(', ')});`, groupIds),
    all('SELECT map_cell FROM simulation_cities WHERE simulation_id = ? AND map_cell IS NOT NULL;', [simulationId])
  ]);
  const cityCells = cities.map((city) => Number(city.map_cell));
  return new Set(groups.filter((group) => group.map_cell !== null && parseOrderType(group.map_order) === 'garrison'
    && cityCells.some((cell) => isWithinKm(grid, Number(group.map_cell), cell, rules.cityRadiusKm))).map((group) => Number(group.id)));
}

async function applyGarrisonBonus(simulationId, stacks) {
  const groupIds = [...new Set(stacks.map((stack) => stack.groupId).filter((id) => id !== null))];
  const rules = await loadBattleRules(simulationId);
  if (rules.garrisonDefenseBonus <= 0) return stacks;
  const garrison = await listGarrisonGroupIds(simulationId, groupIds, rules);
  if (!garrison.size) return stacks;
  return stacks.map((stack) => (garrison.has(stack.groupId)
    ? { ...stack, defense: stack.defense * (1 + rules.garrisonDefenseBonus), garrisonBonus: true }
    : stack));
}

export { applyGarrisonBonus };
