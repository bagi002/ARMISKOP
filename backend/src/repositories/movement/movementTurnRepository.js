import { all, run } from '../../config/database.js';
import { isBaseBound, resolveReserveSpeedFactor } from '../../../../shared/movement/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { runMovementTurn } from '../../models/movementTurnModel.js';
import { moveTerritoryKm2 } from '../simulationAlliedTerritoryRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { saveMapOwnership } from '../simulationMapRepository.js';
import { listAirBases, syncAirBaseOwners } from '../airBases/airBaseRepository.js';
import { loadBattleRules } from '../contactBattles/battleRulesRepository.js';
import { loadContactBattleContext } from '../contactBattles/contactBattleContextRepository.js';
import { createContactBattle, joinContactBattle } from '../contactBattles/contactBattleCreateRepository.js';
import { findSimulationTurnNumber } from '../simulationArmyReserveRepository.js';
import { createCaptureResolver, loadMovementRelations } from './movementRelationsRepository.js';
import { applyCityFallFormationEscapes } from './cityFallFormationEscapeRepository.js';
import { applyCityFallAirEscapes } from './cityFallAirEscapeRepository.js';
import { applyGuerrillaClashes } from '../exile/guerrillaClashRepository.js';
import {
  ensureUnitPositions, isPositionedUnit, listMovementCities, listMovementGroupRows, loadMovementMap, parseOrder
} from './unitPositionRepository.js';

// Korak obracuna poteza "Kretanje" (REQ-SW-349, REQ-SW-350, REQ-SW-353, REQ-SW-355): posle rundi bitaka,
// prije ekonomije. Nove bitke susreta dobijaju prvu rundu u sledecem potezu.
async function listEngagedGroupIds(simulationId) {
  const rows = await all("SELECT group_id FROM simulation_battle_engagements WHERE simulation_id = ? AND status = 'active' AND group_id IS NOT NULL;", [simulationId]);
  return new Set(rows.map((row) => Number(row.group_id)));
}

async function listArmedGroupIds(simulationId) {
  const rows = await all(
    'SELECT DISTINCT group_id FROM simulation_army_weapon_stacks WHERE simulation_id = ? AND quantity > 0 AND transit_kind IS NULL AND group_id IS NOT NULL;',
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.group_id)));
}

function buildCityContext(cities, holderByCell) {
  const cityCells = new Set(cities.map((city) => Number(city.map_cell)));
  const cityCellsByState = new Map();
  const anchorCellByState = new Map();
  const ranked = [...cities].sort((left, right) => Number(right.is_capital) - Number(left.is_capital) || Number(right.population) - Number(left.population));
  ranked.forEach((city) => {
    const holder = Number(holderByCell.get(Number(city.map_cell)));
    if (!cityCellsByState.has(holder)) cityCellsByState.set(holder, new Set());
    cityCellsByState.get(holder).add(Number(city.map_cell));
    const isOwnCapital = Number(city.is_capital) === 1 && Number(city.state_id) === holder;
    if (!anchorCellByState.has(holder) || isOwnCapital) anchorCellByState.set(holder, Number(city.map_cell));
  });
  return { cityCells, cityCellsByState, anchorCellByState };
}

async function persistTerritory(map, holderByCell, changes) {
  if (!changes.length) return;
  map.holders = map.landCells.map((cell) => holderByCell.get(Number(cell)));
  await saveMapOwnership(map);
  const netByPair = new Map();
  changes.forEach((change) => {
    const key = `${change.from}>${change.to}`;
    netByPair.set(key, (netByPair.get(key) ?? 0) + 1);
  });
  for (const [key, count] of netByPair) {
    const [from, to] = key.split('>').map(Number);
    await moveTerritoryKm2(from, to, count * map.cellKm2);
  }
}

async function buildUnits(simulationId) {
  const [rows, engaged, armed] = await Promise.all([
    listMovementGroupRows(simulationId), listEngagedGroupIds(simulationId), listArmedGroupIds(simulationId)
  ]);
  const zones = resolveGroupZones(rows);
  return rows.filter((row) => isPositionedUnit(row, zones) && row.map_cell !== null).map((row) => {
    const zone = resolveGroupZone(zones, row.id);
    const isActive = zone.zone === ARMY_ZONE.ACTIVE;
    const air = isActive && isBaseBound(row.unit_type);
    const ground = isActive && !air;
    const hasArms = armed.has(Number(row.id));
    const order = parseOrder(row.map_order);
    // Rezervni sastav stoji, osim pokreta ka gradu pri ulasku u sastav (REQ-SW-494) i premjestanja
    // u svoj grad, koje ide duplo sporije (REQ-SW-501).
    const keepsOrder = isActive || order?.formationMarch === true || order?.reserveMove === true;
    return {
      id: Number(row.id),
      stateId: Number(row.state_id),
      unitType: row.unit_type,
      cell: Number(row.map_cell),
      progress: Number(row.move_progress) || 0,
      order: keepsOrder ? order : null,
      speedFactor: resolveReserveSpeedFactor(zone),
      engaged: engaged.has(Number(row.id)),
      isAir: air,
      canCapture: ground && Number(row.personnel) > 0,
      // Gerila vlade u egzilu: susret samo na istoj celiji, bez rata okrsaj (REQ-SW-698, REQ-SW-699).
      guerrilla: Number(row.is_guerrilla) === 1,
      canFight: ground && hasArms,
      // Avijacija i helikopteri ulaze u bitku automatski u dometu baze (REQ-SW-538).
      canJoinBattle: (ground || air) && hasArms
    };
  });
}

// Nove bitke pa pridruzivanja (i bitkama nastalim u istom potezu).
async function persistBattles(simulationId, simulation, { created, joins }, shared) {
  const idByKey = new Map();
  for (const battle of created) {
    const battleId = await createContactBattle({ simulationId, simulation, battle, ...shared });
    if (battleId) idByKey.set(battle.key, battleId);
  }
  const grouped = new Map();
  joins.forEach((join) => {
    const battleId = join.battleKey.startsWith('b:') ? Number(join.battleKey.slice(2)) : idByKey.get(join.battleKey);
    if (!battleId) return;
    const key = `${battleId}:${join.role}`;
    if (!grouped.has(key)) grouped.set(key, { battleId, role: join.role, groupIds: [] });
    grouped.get(key).groupIds.push(join.unitId);
  });
  let joined = 0;
  for (const entry of grouped.values()) joined += await joinContactBattle({ simulationId, simulation, ...entry, membersOf: shared.membersOf });
  return { created: idByKey.size, joined };
}

async function resolveSimulationClock(simulationId, simulation) {
  if (simulation) return simulation;
  const [row] = await all('SELECT current_year, current_month FROM simulations WHERE id = ?;', [simulationId]);
  return { turnNumber: await findSimulationTurnNumber(simulationId), currentYear: Number(row?.current_year ?? 0), currentMonth: Number(row?.current_month ?? 1) };
}

async function applyMovementTurn(simulationId, simulationClock = null) {
  const simulation = await resolveSimulationClock(simulationId, simulationClock);
  const movement = await loadMovementRelations(simulationId);
  await ensureUnitPositions(simulationId, movement.relations);
  const context = await loadMovementMap(simulationId);
  if (!context) return { captured: 0, created: 0, joined: 0 };
  const units = await buildUnits(simulationId);
  const cities = await listMovementCities(simulationId);
  const [rules, battleContext] = await Promise.all([
    loadBattleRules(simulationId), loadContactBattleContext(simulationId, simulation.turnNumber, movement.membersOf)
  ]);
  const result = runMovementTurn(units, {
    grid: context.grid,
    holderByCell: context.holderByCell,
    relations: movement.relations,
    captureStateOf: createCaptureResolver(movement),
    confederationOf: movement.confederationOf,
    rules,
    ...battleContext,
    ...buildCityContext(cities, context.holderByCell)
  });

  for (const unit of units) {
    await run('UPDATE simulation_army_groups SET map_cell = ?, move_progress = ?, map_order = ? WHERE id = ?;',
      [unit.cell, unit.progress, unit.order ? JSON.stringify(unit.order) : null, unit.id]);
  }
  await persistTerritory(context.map, context.holderByCell, result.changes);
  const cityCells = new Set(cities.map((city) => Number(city.map_cell)));
  const airBases = await listAirBases(simulationId);
  const airBaseCells = new Set(airBases.map((base) => Number(base.cell)));
  const fallenCities = result.changes.filter((change) => change.city || cityCells.has(Number(change.cell)));
  const fallenAirCells = result.changes.filter((change) => {
    const cell = Number(change.cell);
    return cityCells.has(cell) || airBaseCells.has(cell) || Boolean(change.city);
  });
  let evacuated = 0;
  if (fallenCities.length) {
    const escape = await applyCityFallFormationEscapes(simulationId, {
      fallenCities,
      grid: context.grid,
      holderByCell: context.holderByCell,
      relations: movement.relations
    });
    evacuated = escape.evacuated;
  }
  // Aktivna avijacija/helikopteri ne smiju ostati u okupiranom gradu ili izgubljenoj bazi (REQ-SW-567).
  if (fallenAirCells.length) {
    const airEscape = await applyCityFallAirEscapes(simulationId, {
      fallenCells: fallenAirCells,
      grid: context.grid,
      holderByCell: context.holderByCell,
      relations: movement.relations
    });
    evacuated += airEscape.evacuated;
  }
  if (result.changes.length) {
    await syncSimulationCities(simulationId);
    await syncAirBaseOwners(simulationId, context.holderByCell);
  }
  const battles = await persistBattles(simulationId, simulation, result, { mapContext: context, cities, membersOf: movement.membersOf });
  const guerrillaClashes = await applyGuerrillaClashes(simulationId, units, {
    relations: movement.relations, grid: context.grid, holderByCell: context.holderByCell, rules, turnNumber: simulation.turnNumber
  });
  return { captured: result.changes.length, evacuated, guerrillaClashes, ...battles };
}

export { applyMovementTurn };
