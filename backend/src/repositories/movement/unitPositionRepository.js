import { all, run } from '../../config/database.js';
import { createHexGrid } from '../../../../shared/map/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { isMobilizationCity } from '../../../../shared/movement/index.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { loadGuerrillaPlacement, syncGuerrillaFlags } from '../exile/guerrillaRepository.js';

// Polozaj jedinica (REQ-SW-346): list ima celiju; holding je teziste; Rezerva i zona Rezerve nemaju polozaj.
// Jedinica bez polozaja (nova, ili izasla iz Rezerve) nastaje u baznom gradu vojske (podrazumijevano
// glavni grad). Jedinica u rezervnom sastavu stoji gdje je usla u sastav.
async function listMovementGroupRows(simulationId) {
  return all(
    `SELECT g.id, g.army_id, g.parent_group_id, g.group_type, g.name, g.is_default, g.unit_type, g.personnel,
       g.formation_status, g.formation_ready_turn, g.name_ordinal, g.map_cell, g.move_progress, g.map_order, g.branch_kind,
       COALESCE(g.is_guerrilla, 0) AS is_guerrilla,
       a.state_id, a.base_city_id, a.name AS army_name, a.is_allied_deployment
     FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? ORDER BY g.id ASC;`,
    [simulationId]
  );
}

async function listMovementCities(simulationId) {
  return all(
    'SELECT id, state_id, name, map_cell, is_capital, population FROM simulation_cities WHERE simulation_id = ? ORDER BY id ASC;',
    [simulationId]
  );
}

async function loadMovementMap(simulationId) {
  const map = await findSimulationMap(simulationId);
  if (!map) return null;
  const holderByCell = new Map(map.landCells.map((cell, local) => [Number(cell), Number(map.holders[local])]));
  return { map, grid: createHexGrid(map.cols, map.rows), holderByCell };
}

// Bazni grad ako ga drzi neka od "svojih" drzava, inace glavni (pa najveci) grad svojih drzava.
function resolveArmyBaseCell(army, cities, ownStates, holderByCell) {
  const own = new Set(ownStates.map(Number));
  const held = (city) => own.has(Number(holderByCell.get(Number(city.map_cell))));
  const base = cities.find((city) => Number(city.id) === Number(army.base_city_id) && held(city));
  if (base) return Number(base.map_cell);
  const candidates = cities.filter(held).sort((left, right) => Number(right.is_capital) - Number(left.is_capital)
    || (Number(left.state_id) === Number(army.state_id) ? -1 : 0) - (Number(right.state_id) === Number(army.state_id) ? -1 : 0)
    || Number(right.population) - Number(left.population));
  if (candidates[0]) return Number(candidates[0].map_cell);
  for (const [cell, holder] of holderByCell) if (own.has(Number(holder))) return cell;
  return null;
}

// Nova jedinica bez izabranog grada (REQ-SW-941): bazni pa glavni grad medju dozvoljenim gradovima mobilizacije.
// UN, i vojska bez ijednog dozvoljenog grada, zadrzavaju resolveArmyBaseCell nad svim gradovima.
function resolveNewUnitCell(row, cities, ownStates, context, relations) {
  if ((relations.freeMapStates ?? []).includes(Number(row.state_id))) return resolveArmyBaseCell(row, cities, ownStates, context.holderByCell);
  const enemies = new Set((relations.enemies?.[String(row.state_id)] ?? []).map(Number));
  const scope = { stateId: row.state_id, ownStateIds: ownStates.filter((id) => !enemies.has(Number(id))), holderByCell: context.holderByCell };
  const allowed = cities.filter((city) => isMobilizationCity({
    cell: city.map_cell, officialStateId: resolveCityOfficialStateId(context.map, { cell: city.map_cell })
  }, scope));
  return resolveArmyBaseCell(row, allowed.length ? allowed : cities, ownStates, context.holderByCell);
}

function isPositionedUnit(row, zones) {
  return row.group_type === 'unit' && Number(row.is_default) !== 1 && resolveGroupZone(zones, row.id).zone !== ARMY_ZONE.RESERVE;
}

// Upisuje polozaj jedinicama koje ga nemaju i brise ga jedinicama u zoni Rezerve.
// Vlada u egzilu (REQ-SW-698): na mapi su samo gerilske jedinice, a nastaju u gradu drzave jurisdikcije.
async function ensureUnitPositions(simulationId, relations) {
  const context = await loadMovementMap(simulationId);
  if (!context) return;
  const cities = await listMovementCities(simulationId);
  const placement = await loadGuerrillaPlacement(simulationId, context.map, cities, context.holderByCell);
  await syncGuerrillaFlags(simulationId, placement.exileStateIds);
  const rows = await listMovementGroupRows(simulationId);
  const zones = resolveGroupZones(rows);
  for (const row of rows) {
    const isExile = placement.exileStateIds.has(Number(row.state_id));
    const positioned = isPositionedUnit(row, zones) && (!isExile || Number(row.is_guerrilla) === 1);
    if (!positioned && row.map_cell !== null) {
      await run('UPDATE simulation_army_groups SET map_cell = NULL, map_order = NULL, move_progress = 0 WHERE id = ?;', [row.id]);
    } else if (positioned && (row.map_cell === null || !context.holderByCell.has(Number(row.map_cell)))) {
      const ownStates = relations.ownStates[String(row.state_id)] ?? [Number(row.state_id)];
      const cell = isExile
        ? await placement.baseCellOf(row.state_id)
        : resolveNewUnitCell(row, cities, ownStates, context, relations);
      if (cell !== null) await run('UPDATE simulation_army_groups SET map_cell = ?, move_progress = 0 WHERE id = ?;', [cell, row.id]);
    }
  }
}

function parseOrder(value) {
  if (!value) return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export { ensureUnitPositions, isPositionedUnit, listMovementCities, listMovementGroupRows, loadMovementMap, parseOrder, resolveArmyBaseCell };
