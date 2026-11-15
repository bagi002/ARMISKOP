import { all } from '../../config/database.js';
import {
  createCellAccess, isBaseBound, resolveEnemyStates, resolveOwnStates, resolveStacksStrength
} from '../../../../shared/movement/index.js';
import { resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { loadMovementRelations } from '../movement/movementRelationsRepository.js';
import {
  ensureUnitPositions, listMovementCities, listMovementGroupRows, loadMovementMap, parseOrder, resolveArmyBaseCell
} from '../movement/unitPositionRepository.js';
import { listAirBases } from '../airBases/airBaseRepository.js';
import { loadBattleRules } from '../contactBattles/battleRulesRepository.js';
import { resolveSideStrengths } from '../contactBattles/contactBattleEndRepository.js';
import { listArmyGoals } from './generalGoalRepository.js';

// Svijet planera generala (REQ-SW-391..394): mapa, jedinice sa snagom i naredjenjima, bitke vojske i ciljevi.
async function loadGroupStrengths(simulationId) {
  const rows = await all('SELECT group_id, attack, defense, health, quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ?;', [simulationId]);
  const byGroup = new Map();
  rows.forEach((row) => {
    const key = Number(row.group_id);
    if (!byGroup.has(key)) byGroup.set(key, []);
    byGroup.get(key).push(row);
  });
  return new Map([...byGroup].map(([groupId, stacks]) => [groupId, resolveStacksStrength(stacks)]));
}

// Komada po kategoriji svake grupe, za trku u naoruzanju (REQ-SW-503).
async function loadGroupCategories(simulationId) {
  const rows = await all('SELECT group_id, category, SUM(quantity) AS quantity FROM simulation_army_weapon_stacks WHERE simulation_id = ? GROUP BY group_id, category;', [simulationId]);
  const byGroup = new Map();
  rows.forEach((row) => {
    const key = Number(row.group_id);
    if (!byGroup.has(key)) byGroup.set(key, {});
    byGroup.get(key)[row.category] = Number(row.quantity) || 0;
  });
  return byGroup;
}

async function loadEngagements(simulationId) {
  const rows = await all(
    "SELECT group_id, battle_id, side, army_id FROM simulation_battle_engagements WHERE simulation_id = ? AND status = 'active' AND group_id IS NOT NULL;",
    [simulationId]
  );
  return rows.map((row) => ({ groupId: Number(row.group_id), battleId: Number(row.battle_id), side: row.side, armyId: Number(row.army_id) }));
}

function toUnit(row, zones, strengths, engagedByGroup, categories) {
  const zone = resolveGroupZone(zones, row.id);
  return {
    id: Number(row.id), armyId: Number(row.army_id), stateId: Number(row.state_id), name: row.name,
    parentId: row.parent_group_id === null ? null : Number(row.parent_group_id), unitType: row.unit_type,
    cell: row.map_cell === null ? null : Number(row.map_cell), strength: strengths.get(Number(row.id)) ?? 0,
    personnel: Number(row.personnel) || 0, categories: categories.get(Number(row.id)) ?? {},
    order: parseOrder(row.map_order), engagedBattleId: engagedByGroup.get(Number(row.id)) ?? null,
    zone: zone.zone, phase: zone.phase, formationOwnerId: zone.ownerGroupId, baseBound: isBaseBound(row.unit_type)
  };
}

async function loadArmyBattles(armyId, engagements, rules) {
  const ownByBattle = new Map();
  engagements.filter((entry) => entry.armyId === armyId).forEach((entry) => {
    if (!ownByBattle.has(entry.battleId)) ownByBattle.set(entry.battleId, { side: entry.side, groupIds: [] });
    ownByBattle.get(entry.battleId).groupIds.push(entry.groupId);
  });
  const battles = [];
  for (const [battleId, own] of ownByBattle) {
    const [row] = await all("SELECT * FROM simulation_battles WHERE id = ? AND status = 'active';", [battleId]);
    if (!row || row.map_center_cell === null || row.map_center_cell === undefined) continue;
    const strengths = await resolveSideStrengths(battleId);
    const isAttacker = own.side === 'attacker';
    battles.push({
      id: battleId, name: row.name, cell: Number(row.map_center_cell),
      ourStrength: isAttacker ? strengths.attacker : strengths.defender,
      enemyStrength: isAttacker ? strengths.defender : strengths.attacker,
      ourReference: Number(isAttacker ? row.ref_attacker_points : row.ref_defender_points) || 0,
      breakRatio: isAttacker ? rules.attackerBreakRatio : rules.defenderBreakRatio,
      armyUnitIds: own.groupIds
    });
  }
  return battles;
}

function countCells(holderByCell) {
  const counts = new Map();
  holderByCell.forEach((holder) => counts.set(Number(holder), (counts.get(Number(holder)) ?? 0) + 1));
  return counts;
}

async function loadStateNames(simulationId) {
  const rows = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]);
  return Object.fromEntries(rows.map((row) => [Number(row.id), row.name]));
}

async function countStateArmies(simulationId, stateId) {
  const [row] = await all('SELECT COUNT(*) AS total FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, stateId]);
  return Number(row?.total) || 1;
}

// null kada simulacija nema mapu ili vojska ne postoji.
async function loadGeneralWorld(simulationId, armyId) {
  const [army] = await all('SELECT id, state_id, base_city_id, name FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, armyId]);
  if (!army) return null;
  const movement = await loadMovementRelations(simulationId);
  await ensureUnitPositions(simulationId, movement.relations);
  const context = await loadMovementMap(simulationId);
  if (!context) return null;
  const stateId = Number(army.state_id);
  const rows = await listMovementGroupRows(simulationId);
  const zones = resolveGroupZones(rows);
  const strengths = await loadGroupStrengths(simulationId);
  const engagements = await loadEngagements(simulationId);
  const engagedByGroup = new Map(engagements.map((entry) => [entry.groupId, entry.battleId]));
  const categories = await loadGroupCategories(simulationId);
  const units = rows.filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1 && row.map_cell !== null)
    .map((row) => toUnit(row, zones, strengths, engagedByGroup, categories));
  const ownStates = resolveOwnStates(movement.relations, stateId);
  const cityRows = await listMovementCities(simulationId);
  const rules = await loadBattleRules(simulationId);
  return {
    simulationId, armyId: Number(armyId), stateId, armyName: army.name, grid: context.grid, holderByCell: context.holderByCell,
    relations: movement.relations, ownStates, enemyStates: resolveEnemyStates(movement.relations, stateId),
    confederationOf: new Map([...movement.membersOf].flatMap(([confederationId, members]) => (
      [...members].map((memberId) => [Number(memberId), Number(confederationId)])
    ))),
    isAllowed: createCellAccess(context.holderByCell, movement.relations, stateId), rules,
    baseCell: resolveArmyBaseCell(army, cityRows, [...ownStates], context.holderByCell),
    cities: cityRows.map((city) => ({
      id: Number(city.id), stateId: Number(city.state_id), name: city.name, cell: Number(city.map_cell),
      officialStateId: resolveCityOfficialStateId(context.map, { cell: city.map_cell })
    })),
    airBases: await listAirBases(simulationId),
    units,
    armyUnits: units.filter((unit) => unit.armyId === Number(armyId)),
    armyGroups: rows.filter((row) => Number(row.army_id) === Number(armyId)).map((row) => ({
      id: Number(row.id), parentId: row.parent_group_id === null ? null : Number(row.parent_group_id), type: row.group_type,
      isDefault: Number(row.is_default) === 1, isBranch: Boolean(row.branch_kind), unitType: row.unit_type, name: row.name
    })),
    battles: await loadArmyBattles(Number(armyId), engagements, rules),
    goals: await listArmyGoals(armyId),
    cellCounts: countCells(context.holderByCell),
    stateArmyCount: await countStateArmies(simulationId, stateId),
    stateNames: await loadStateNames(simulationId),
    sectorDeficit: false
  };
}

export { loadGeneralWorld, loadGroupStrengths };
