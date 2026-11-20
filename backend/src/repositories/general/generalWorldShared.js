import { all } from '../../config/database.js';
import { resolveStacksStrength } from '../../../../shared/movement/index.js';
import { cachedInPhase } from '../cache/phaseCache.js';
import { loadMovementRelations } from '../movement/movementRelationsRepository.js';
import { ensureUnitPositions, listMovementCities, listMovementGroupRows, loadMovementMap } from '../movement/unitPositionRepository.js';
import { listAirBases } from '../airBases/airBaseRepository.js';
import { loadBattleRules } from '../contactBattles/battleRulesRepository.js';

// Dijeljeni, skupi citanja za loadGeneralWorld — jednom po AI fazi generala (REQ-SW-476/562).

async function loadGroupStrengths(simulationId) {
  return cachedInPhase(`generalStrengths:${simulationId}`, async () => {
    const rows = await all(
      'SELECT group_id, attack, defense, health, quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ?;',
      [simulationId]
    );
    const byGroup = new Map();
    rows.forEach((row) => {
      const key = Number(row.group_id);
      if (!byGroup.has(key)) byGroup.set(key, []);
      byGroup.get(key).push(row);
    });
    return new Map([...byGroup].map(([groupId, stacks]) => [groupId, resolveStacksStrength(stacks)]));
  });
}

async function loadGroupCategories(simulationId) {
  return cachedInPhase(`generalCategories:${simulationId}`, async () => {
    const rows = await all(
      'SELECT group_id, category, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ? GROUP BY group_id, category;',
      [simulationId]
    );
    const byGroup = new Map();
    rows.forEach((row) => {
      const key = Number(row.group_id);
      if (!byGroup.has(key)) byGroup.set(key, {});
      byGroup.get(key)[row.category] = Number(row.quantity) || 0;
    });
    return byGroup;
  });
}

async function loadEngagements(simulationId) {
  return cachedInPhase(`generalEngagements:${simulationId}`, async () => {
    const rows = await all(
      "SELECT group_id, battle_id, side, army_id FROM simulation_battle_engagements WHERE simulation_id = ? AND status = 'active' AND group_id IS NOT NULL;",
      [simulationId]
    );
    return rows.map((row) => ({
      groupId: Number(row.group_id),
      battleId: Number(row.battle_id),
      side: row.side,
      armyId: Number(row.army_id)
    }));
  });
}

async function loadSharedMovement(simulationId) {
  return cachedInPhase(`generalMovement:${simulationId}`, async () => {
    const movement = await loadMovementRelations(simulationId);
    await ensureUnitPositions(simulationId, movement.relations);
    const context = await loadMovementMap(simulationId);
    const cityRows = await listMovementCities(simulationId);
    const rules = await loadBattleRules(simulationId);
    const airBases = await listAirBases(simulationId);
    const stateRows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
    return {
      movement,
      context,
      cityRows,
      rules,
      airBases,
      stateNames: Object.fromEntries(stateRows.map((row) => [Number(row.id), row.name]))
    };
  });
}

async function loadSharedGroupRows(simulationId) {
  return cachedInPhase(`generalGroupRows:${simulationId}`, () => listMovementGroupRows(simulationId));
}

export {
  loadEngagements,
  loadGroupCategories,
  loadGroupStrengths,
  loadSharedGroupRows,
  loadSharedMovement
};
