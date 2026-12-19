import { all } from '../../config/database.js';
import { cellAtPoint, cellCenterX, cellCenterY } from '../../../../shared/map/index.js';
import { RESERVE_ORDER_TYPES, findNearestAllowedCell, resolveEnemyStates } from '../../../../shared/movement/index.js';
import { resolveGuerrillaAttackTarget } from './guerrillaAttackTargetResolver.js';

// Cilj naredjenja (REQ-SW-347) kao celija mape; greske su poruke za korisnika.
function orderError(message) {
  const error = new Error(message);
  error.statusCode = 400;
  return error;
}

function landCell(context, value) {
  const cell = Number(value);
  if (!Number.isInteger(cell) || !context.holderByCell.has(cell)) throw orderError('Cilj mora biti celija kopna na mapi.');
  return cell;
}

// Teziste prvih celija fronta bitke (isto kao ikona bitke na mapi).
function battleCell(grid, battleRow) {
  const parse = (value) => {
    try { return JSON.parse(value ?? '[]'); } catch { return []; }
  };
  const target = parse(battleRow.map_target_cells);
  const cells = (target.length ? target : parse(battleRow.map_backline_cells)).slice(0, 8).map(Number);
  if (!cells.length) return null;
  const x = cells.reduce((sum, cell) => sum + cellCenterX(grid, cell), 0) / cells.length;
  const y = cells.reduce((sum, cell) => sum + cellCenterY(grid, cell), 0) / cells.length;
  return cellAtPoint(grid, x, y);
}

// Baza avijacije (REQ-SW-357): grad ili izgradjena vazduhoplovna baza koju drzi neka od "svojih" drzava.
function resolveRebaseTarget({ context, relations, armyStateId, payload, cities, airBases }) {
  const own = new Set((relations.ownStates[String(armyStateId)] ?? [armyStateId]).map(Number));
  const isOwn = (cell) => own.has(Number(context.holderByCell.get(cell)));
  if (payload.targetBaseId !== undefined && payload.targetBaseId !== null) {
    const base = airBases.find((entry) => entry.id === Number(payload.targetBaseId));
    if (!base || !isOwn(base.cell)) throw orderError('Izaberi vazduhoplovnu bazu svoje drzave.');
    return { target: { baseId: base.id, cell: base.cell }, cell: base.cell };
  }
  const city = cities.find((entry) => Number(entry.id) === Number(payload.targetCityId));
  if (!city) throw orderError('Izaberi grad ili vazduhoplovnu bazu.');
  if (!isOwn(Number(city.map_cell))) throw orderError('Avijacija se premjesta samo u grad koji drzi njena drzava.');
  return { target: { cityId: Number(city.id), cell: Number(city.map_cell) }, cell: Number(city.map_cell) };
}

async function resolveOrderTarget({ simulationId, context, relations, armyStateId, type, payload, rows, cities, isAllowed, airBases = [] }) {
  const cityById = new Map(cities.map((city) => [Number(city.id), city]));
  const enemies = resolveEnemyStates(relations, armyStateId);
  if (type === 'hold') return { target: {}, cell: null };
  if (type === 'rebase') return resolveRebaseTarget({ context, relations, armyStateId, payload, cities, airBases });
  if (type === 'move' || type === 'retreat') {
    const cell = landCell(context, payload.targetCell);
    if (!isAllowed(cell)) throw orderError('Na tu teritoriju vojska ne smije: u miru samo svoja, u ratu i neprijateljska.');
    return { target: { cell }, cell };
  }
  if (type === 'garrison' || (type === 'attack' && payload.targetCityId !== undefined)) {
    const city = cityById.get(Number(payload.targetCityId));
    if (!city) throw orderError('Izaberi grad.');
    const cell = Number(city.map_cell);
    if (type === 'attack' && !enemies.has(Number(context.holderByCell.get(cell)))) throw orderError('Napasti se moze samo grad neprijatelja.');
    if (type !== 'attack' && !isAllowed(cell)) throw orderError('Grad nije na teritoriji na koju vojska smije.');
    return { target: { cityId: Number(city.id), cell }, cell };
  }
  if (type === 'attack') {
    const targetRow = rows.find((row) => Number(row.id) === Number(payload.targetGroupId));
    if (!targetRow || targetRow.map_cell === null) {
      const cell = landCell(context, payload.targetCell);
      return { target: { cell }, cell };
    }
    if (Number(targetRow.is_guerrilla) === 1) {
      return resolveGuerrillaAttackTarget({ simulationId, context, relations, armyStateId, targetRow, rows });
    }
    if (!enemies.has(Number(targetRow.state_id))) throw orderError('Napasti se moze samo jedinica drzave sa kojom je rat.');
    return { target: { groupId: Number(targetRow.id), cell: Number(targetRow.map_cell) }, cell: Number(targetRow.map_cell) };
  }
  if (type === 'patrol') {
    const cells = (Array.isArray(payload.patrolCells) ? payload.patrolCells : []).map((cell) => landCell(context, cell));
    if (cells.length !== 2 || !cells.every(isAllowed)) throw orderError('Patrola trazi dvije dozvoljene tacke.');
    return { target: { cells }, cell: cells[0] };
  }
  if (type === 'join_battle') {
    const [battleRow] = await all(
      `SELECT id, war_id, map_target_cells, map_backline_cells FROM simulation_battles
       WHERE simulation_id = ? AND id = ? AND status = 'active';`,
      [simulationId, Number(payload.targetBattleId)]
    );
    if (!battleRow) throw orderError('Izaberi aktivnu bitku.');
    const center = battleCell(context.grid, battleRow);
    const cell = center === null ? -1 : findNearestAllowedCell(context.grid, center, isAllowed);
    if (cell < 0) throw orderError('Do bitke se ne moze doci po dozvoljenoj teritoriji.');
    return { target: { battleId: Number(battleRow.id), warId: Number(battleRow.war_id), cell }, cell };
  }
  throw orderError('Nepoznato naredjenje.');
}

// Rezervni sastav se premjesta samo u grad koji drzi neka od "svojih" drzava (REQ-SW-501).
function assertReserveOrderType(type) {
  if (!RESERVE_ORDER_TYPES.includes(type)) {
    throw orderError('Jedinica u rezervnom sastavu se samo premjesta u svoj grad: "Garnizon" (avijacija "Premjesti u bazu").');
  }
}

function assertReserveTarget({ context, relations, armyStateId, cell }) {
  const own = new Set((relations.ownStates[String(armyStateId)] ?? [armyStateId]).map(Number));
  if (!own.has(Number(context.holderByCell.get(cell)))) throw orderError('Rezervni sastav se premjesta samo u grad svoje drzave.');
}

// Formacija zadrzava raspored: svaka jedinica cilja tacku cilja + svoj pomak od tezista formacije.
function resolveFormationTargets(grid, units, targetCell, isAllowed) {
  if (units.length <= 1 || targetCell === null) return new Map(units.map((unit) => [unit.id, targetCell]));
  const cx = units.reduce((sum, unit) => sum + cellCenterX(grid, unit.cell), 0) / units.length;
  const cy = units.reduce((sum, unit) => sum + cellCenterY(grid, unit.cell), 0) / units.length;
  const tx = cellCenterX(grid, targetCell);
  const ty = cellCenterY(grid, targetCell);
  return new Map(units.map((unit) => {
    const cell = cellAtPoint(grid, tx + cellCenterX(grid, unit.cell) - cx, ty + cellCenterY(grid, unit.cell) - cy);
    const allowed = cell >= 0 ? findNearestAllowedCell(grid, cell, isAllowed, 3) : -1;
    return [unit.id, allowed >= 0 ? allowed : targetCell];
  }));
}

export { assertReserveOrderType, assertReserveTarget, battleCell, orderError, resolveFormationTargets, resolveOrderTarget };
