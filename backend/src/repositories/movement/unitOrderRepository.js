import { all, run } from '../../config/database.js';
import { ORDER_TYPES, createCellAccess, findHexPath, isBaseBound } from '../../../../shared/movement/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { withdrawBattleUnits } from '../simulationBattleWithdrawalRepository.js';
import { findSimulationTurnNumber } from '../simulationArmyReserveRepository.js';
import { loadMovementRelations } from './movementRelationsRepository.js';
import { assertReserveOrderType, assertReserveTarget, orderError, resolveFormationTargets, resolveOrderTarget } from './orderTargetResolver.js';
import { joinAirUnitsToBattle } from './airStrikeRepository.js';
import { listAirBases } from '../airBases/airBaseRepository.js';
import {
  ensureUnitPositions, isPositionedUnit, listMovementCities, listMovementGroupRows, loadMovementMap, parseOrder
} from './unitPositionRepository.js';

const NO_PATH_MESSAGE = 'Nema puta do cilja po teritoriji na koju vojska smije.';

// Naredjenja (REQ-SW-347): naredjenje formaciji dobijaju sve njene jedinice (formationId); posebno
// naredjenje jedinici je izdvaja iz zajednickog kretanja. Putanje se racunaju odmah, pa se greska
// (nema puta, zabranjena teritorija) javlja pri davanju naredjenja.
function collectUnitRows(rows, group) {
  if (group.group_type === 'unit') return [group];
  const childrenOf = new Map();
  rows.forEach((row) => {
    const key = Number(row.parent_group_id);
    if (!childrenOf.has(key)) childrenOf.set(key, []);
    childrenOf.get(key).push(row);
  });
  const result = [];
  const visit = (node) => (childrenOf.get(Number(node.id)) ?? []).forEach((child) => {
    if (child.group_type === 'unit') result.push(child); else visit(child);
  });
  visit(group);
  return result;
}

// skipForced (naredjenje igraca, REQ-SW-948): jedinica u prinudnom povlacenju ne blokira ostatak formacije.
async function loadOrderGroup(simulationId, armyId, groupId, { skipForced = false } = {}) {
  const rows = await listMovementGroupRows(simulationId);
  const group = rows.find((row) => Number(row.id) === Number(groupId) && Number(row.army_id) === Number(armyId));
  if (!group) {
    const error = new Error('Grupa nije pronadjena u izabranoj vojsci.');
    error.statusCode = 404;
    throw error;
  }
  if (Number(group.is_default) === 1) throw orderError('Rezerva je u glavnom gradu i nije na mapi.');
  const zones = resolveGroupZones(rows);
  const placed = collectUnitRows(rows, group).filter((row) => isPositionedUnit(row, zones) && row.map_cell !== null);
  if (!placed.length) throw orderError('Nijedna jedinica ove grupe nije na mapi.');
  // Jedinice u rezervnom sastavu ostaju gdje jesu; naredjenje dobijaju ostale jedinice formacije (REQ-SW-495).
  // Grupa samo od rezervnog sastava se moze premjestiti u svoj grad (reserveOnly, REQ-SW-501).
  const active = placed.filter((row) => resolveGroupZone(zones, row.id).zone !== ARMY_ZONE.FORMATION);
  const reserveOnly = active.length === 0;
  const candidates = reserveOnly ? placed : active;
  // Prinudno povlacenje iz bitke (REQ-SW-356) ili sa zabranjene teritorije (REQ-SW-568) se ne mijenja.
  const free = candidates.filter((row) => !parseOrder(row.map_order)?.forced);
  const forced = candidates.map((row) => parseOrder(row.map_order)).filter((order) => order?.forced);
  if (forced.length && !(skipForced && free.length)) {
    const illegal = forced.some((order) => order.illegalStayReturn);
    throw orderError(illegal
      ? 'Jedinica se automatski vraca sa teritorije bez prava prolaza; naredjenje se ne moze mijenjati dok ne stigne.'
      : 'Jedinica je u prinudnom povlacenju posle poraza; naredjenje se ne moze mijenjati dok ne stigne.');
  }
  return { rows, group, units: free, reserveOnly, skipped: { reserve: placed.length - candidates.length, forced: forced.length } };
}

function pickMovers(type, units) {
  const airborne = units.filter((row) => isBaseBound(row.unit_type));
  const ground = units.filter((row) => !isBaseBound(row.unit_type));
  if (type === 'join_battle' && airborne.length) return ground;
  if (type === 'rebase') {
    if (!airborne.length) throw orderError('"Premjesti u bazu" vazi za vazduhoplovne i helikopterske jedinice.');
    return airborne;
  }
  if (!ground.length) throw orderError('Vazduhoplovne i helikopterske jedinice stoje u bazi; koristi "Premjesti u bazu".');
  return ground;
}

function listActiveEngagements(simulationId, groupIds) {
  return all(
    `SELECT e.group_id, e.battle_id, e.side, b.war_id FROM simulation_battle_engagements e
     INNER JOIN simulation_battles b ON b.id = e.battle_id
     WHERE e.simulation_id = ? AND e.status = 'active' AND e.group_id IN (${groupIds.map(() => '?').join(', ')});`,
    [simulationId, ...groupIds]
  );
}

// Povlacenje angazovane jedinice je dobrovoljno napustanje bitke: cilj bar retreatKm od centra
// preko svoje teritorije, a opkoljenoj jedinici se odbija (REQ-SW-356, REQ-SW-454).
async function withdrawFromBattles(simulationId, rows) {
  const byBattle = new Map();
  rows.forEach((row) => {
    const key = `${row.battle_id}:${row.side}`;
    if (!byBattle.has(key)) byBattle.set(key, { warId: Number(row.war_id), battleId: Number(row.battle_id), side: row.side, groupIds: [] });
    byBattle.get(key).groupIds.push(Number(row.group_id));
  });
  for (const entry of byBattle.values()) {
    await withdrawBattleUnits(simulationId, entry.warId, entry.battleId, { side: entry.side, groupIds: entry.groupIds, expectedVersion: null });
  }
}

// issuedBy = 'general' oznacava naredjenje generala (AI na mapi); HTTP ruta ga ne prosledjuje.
// Formacija po naredjenju igraca ide cijela na izabranu celiju; generalova cuva raspored (REQ-SW-948).
// Vraca broj jedinica koje nisu krenule: { reserve, forced, air, noPath }.
// orderExtra se upisuje u naredjenje (npr. formationMarch za pokret ka gradu rezervnog sastava, REQ-SW-494).
async function issueGroupOrder(simulationId, armyId, groupId, payload = {}, { issuedBy = null, orderExtra = null } = {}) {
  const type = String(payload.type ?? '');
  if (!ORDER_TYPES.includes(type)) throw orderError('Nepoznato naredjenje.');
  const movement = await loadMovementRelations(simulationId);
  await ensureUnitPositions(simulationId, movement.relations);
  const context = await loadMovementMap(simulationId);
  if (!context) throw orderError('Simulacija nema mapu.');
  const isPlayer = issuedBy === 'player';
  const { rows, group, units, reserveOnly, skipped } = await loadOrderGroup(simulationId, armyId, groupId, { skipForced: isPlayer });
  // General primaoca ne komanduje jedinicom koju je poslao saveznik (REQ-SW-938).
  if (issuedBy === 'general' && Number(group.is_allied_deployment) === 1) throw orderError('Jedinicom koju je poslao saveznik komanduje posiljalac.');
  if (group.branch_kind) throw orderError('Vid vojske nije formacija na mapi; naredjenje se daje njegovim jedinicama.');
  if (reserveOnly) assertReserveOrderType(type);
  const airborne = type === 'join_battle' ? units.filter((row) => isBaseBound(row.unit_type)) : [];
  if (airborne.length) await withOrderTransaction(() => joinAirUnitsToBattle({
    simulationId, context, battleId: payload.targetBattleId, rows: airborne, membersOf: movement.membersOf
  }));
  const movers = pickMovers(type, units);
  const isGroundOrder = type !== 'rebase' && type !== 'join_battle';
  const result = { ...skipped, air: isGroundOrder ? units.length - movers.length : 0, noPath: 0 };
  if (!movers.length) return result;
  const isAllowed = createCellAccess(context.holderByCell, movement.relations, group.state_id);
  const cities = await listMovementCities(simulationId);
  const { target, cell } = await resolveOrderTarget({
    simulationId, context, relations: movement.relations, armyStateId: group.state_id, type, payload, rows, cities, isAllowed,
    airBases: type === 'rebase' ? await listAirBases(simulationId) : []
  });
  if (reserveOnly) assertReserveTarget({ context, relations: movement.relations, armyStateId: group.state_id, cell });
  const extra = reserveOnly ? { ...(orderExtra ?? {}), reserveMove: true, friendlyOnly: true } : orderExtra;
  const engagements = type === 'retreat' ? await listActiveEngagements(simulationId, movers.map((row) => Number(row.id))) : [];
  const engagedIds = new Set(engagements.map((row) => Number(row.group_id)));
  const models = movers.filter((row) => !engagedIds.has(Number(row.id))).map((row) => ({ id: Number(row.id), cell: Number(row.map_cell) }));
  const needsPath = type !== 'hold' && type !== 'rebase';
  // Garnizon okuplja sve jedinice bloka u izabranom gradu, a igracevo naredjenje na izabranoj celiji.
  const gather = isPlayer || (issuedBy === 'general' && type === 'garrison');
  const targets = needsPath && !gather ? resolveFormationTargets(context.grid, models, cell, isAllowed) : null;
  const formationId = group.group_type === 'holding' ? Number(group.id) : null;
  const issuedTurn = await findSimulationTurnNumber(simulationId);
  const orders = models.flatMap((unit) => {
    const unitTarget = targets ? targets.get(unit.id) : (gather && needsPath) || type === 'rebase' ? cell : null;
    const path = needsPath ? findHexPath(context.grid, unit.cell, unitTarget, isAllowed) : null;
    if (needsPath && !path) {
      if (!isPlayer) throw orderError(NO_PATH_MESSAGE);
      result.noPath += 1;
      return [];
    }
    return {
      id: unit.id,
      order: {
        type,
        target,
        unitTarget,
        path,
        formationId,
        issuedTurn,
        patrolIndex: 0,
        originCell: unit.cell,
        ...(issuedBy ? { issuedBy } : {}),
        ...(extra ?? {})
      }
    };
  });
  if (result.noPath && !orders.length && !engagements.length) throw orderError(NO_PATH_MESSAGE);

  if (engagements.length) await withdrawFromBattles(simulationId, engagements);
  await withOrderTransaction(async () => {
    for (const entry of orders) {
      await run('UPDATE simulation_army_groups SET map_order = ?, move_progress = 0 WHERE id = ?;', [JSON.stringify(entry.order), entry.id]);
    }
  });
  return result;
}

async function withOrderTransaction(work) {
  await run('BEGIN TRANSACTION;');
  try {
    const result = await work();
    await run('COMMIT;');
    return result;
  } catch (error) {
    await run('ROLLBACK;');
    throw error;
  }
}

async function cancelGroupOrder(simulationId, armyId, groupId) {
  const { units, reserveOnly } = await loadOrderGroup(simulationId, armyId, groupId, { skipForced: true });
  if (reserveOnly) throw orderError('Rezervni sastav ne staje van grada; izaberi drugi svoj grad.');
  for (const row of units) await run('UPDATE simulation_army_groups SET map_order = NULL, move_progress = 0 WHERE id = ?;', [row.id]);
}

export { cancelGroupOrder, collectUnitRows, issueGroupOrder };
