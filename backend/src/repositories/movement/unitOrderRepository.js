import { all, run } from '../../config/database.js';
import { ORDER_TYPES, createCellAccess, createReserveAccess, findHexPath, isBaseBound } from '../../../../shared/movement/index.js';
import { countByCity, planReserveFollow } from '../../models/reserveFollowModel.js';
import { withdrawBattleUnits } from '../simulationBattleWithdrawalRepository.js';
import { findSimulationTurnNumber } from '../simulationArmyReserveRepository.js';
import { loadMovementRelations } from './movementRelationsRepository.js';
import { assertReserveOrderType, assertReserveTarget, orderError, resolveFormationTargets, resolveOrderTarget } from './orderTargetResolver.js';
import { AIR_ONLY_MESSAGE, NO_PATH_MESSAGE, loadOrderGroup, pickMovers } from './orderGroupLoader.js';
import { joinAirUnitsToBattle } from './airStrikeRepository.js';
import { listAirBases } from '../airBases/airBaseRepository.js';
import {
  ensureUnitPositions, listMovementCities, loadMovementMap
} from './unitPositionRepository.js';

// Naredjenja (REQ-SW-347): naredjenje formaciji dobijaju sve njene jedinice (formationId); posebno
// naredjenje jedinici je izdvaja iz zajednickog kretanja. Putanje se racunaju odmah, pa se greska
// (nema puta, zabranjena teritorija) javlja pri davanju naredjenja.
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
// "Kreni" i "Garnizon" salju i rezervni sastav, ali u svoj grad najblizi cilju (REQ-SW-949).
// Vraca broj jedinica koje nisu krenule { reserve, forced, air, noPath } i gradove rezervnog sastava (reserveCities).
// orderExtra se upisuje u naredjenje (npr. formationMarch za pokret ka gradu rezervnog sastava, REQ-SW-494).
// isNested: pozivalac je vec otvorio transakciju, pa greska kasnijeg naredjenja ponistava i ovo (REQ-SW-1434).
// isPreview: isti obračun bez ijedne izmjene (REQ-SW-1436); vraća i sastavljena naređenja sa redovima jedinica.
async function issueGroupOrder(simulationId, armyId, groupId, payload = {}, { issuedBy = null, orderExtra = null, isNested = false, isPreview = false } = {}) {
  const type = String(payload.type ?? '');
  if (!ORDER_TYPES.includes(type)) throw orderError('Nepoznato naredjenje.');
  const movement = await loadMovementRelations(simulationId);
  if (!isPreview) await ensureUnitPositions(simulationId, movement.relations);
  const context = await loadMovementMap(simulationId);
  if (!context) throw orderError('Simulacija nema mapu.');
  const isPlayer = issuedBy === 'player';
  const { rows, group, units, reserveOnly, reserveRows, forcedCount } = await loadOrderGroup(simulationId, armyId, groupId, { skipForced: isPlayer });
  // General primaoca ne komanduje jedinicom koju je poslao saveznik (REQ-SW-938).
  if (issuedBy === 'general' && Number(group.is_allied_deployment) === 1) throw orderError('Jedinicom koju je poslao saveznik komanduje posiljalac.');
  if (group.branch_kind) throw orderError('Vid vojske nije formacija na mapi; naredjenje se daje njegovim jedinicama.');
  // Izricit "Garnizon" samog rezervnog sastava ide tacno u izabrani grad (REQ-SW-501).
  const isFollow = isPlayer && (type === 'move' || (type === 'garrison' && !reserveOnly)) && reserveRows.length > 0;
  if (reserveOnly && !isFollow) assertReserveOrderType(type);
  const airborne = type === 'join_battle' ? units.filter((row) => isBaseBound(row.unit_type)) : [];
  if (airborne.length && !isPreview) await withOrderTransaction(() => joinAirUnitsToBattle({
    simulationId, context, battleId: payload.targetBattleId, rows: airborne, membersOf: movement.membersOf
  }));
  const reserveAir = isPlayer && type === 'rebase' && !reserveOnly ? reserveRows.filter((row) => isBaseBound(row.unit_type)) : [];
  const leaders = reserveOnly && isFollow ? [] : [...units, ...reserveAir];
  const hasGround = leaders.some((row) => !isBaseBound(row.unit_type));
  const movers = isFollow && !hasGround ? [] : pickMovers(type, leaders);
  const isGroundOrder = type !== 'rebase' && type !== 'join_battle';
  const result = {
    reserve: reserveOnly || isFollow ? 0 : reserveRows.length - reserveAir.length,
    forced: forcedCount, air: isGroundOrder ? leaders.length - movers.length : 0, noPath: 0, reserveCities: []
  };
  if (!movers.length && !isFollow) return isPreview ? { ...result, orders: [], rows: [] } : result;
  const isAllowed = createCellAccess(context.holderByCell, movement.relations, group.state_id);
  const cities = await listMovementCities(simulationId);
  const { target, cell } = await resolveOrderTarget({
    simulationId, context, relations: movement.relations, armyStateId: group.state_id, type, payload, rows, cities, isAllowed,
    airBases: type === 'rebase' ? await listAirBases(simulationId) : []
  });
  if (reserveOnly && !isFollow) assertReserveTarget({ context, relations: movement.relations, armyStateId: group.state_id, cell });
  const reserveExtra = { ...(orderExtra ?? {}), reserveMove: true, friendlyOnly: true };
  const reserveIds = new Set(reserveRows.map((row) => Number(row.id)));
  const engagements = type === 'retreat' ? await listActiveEngagements(simulationId, movers.map((row) => Number(row.id))) : [];
  const engagedIds = new Set(engagements.map((row) => Number(row.group_id)));
  const models = movers.filter((row) => !engagedIds.has(Number(row.id))).map((row) => ({ id: Number(row.id), cell: Number(row.map_cell) }));
  const needsPath = type !== 'hold' && type !== 'rebase';
  // Garnizon okuplja sve jedinice bloka u izabranom gradu, a igracevo naredjenje na izabranoj celiji.
  const gather = isPlayer || (issuedBy === 'general' && type === 'garrison');
  const targets = needsPath && !gather ? resolveFormationTargets(context.grid, models, cell, isAllowed) : null;
  const formationId = group.group_type === 'holding' ? Number(group.id) : null;
  const issuedTurn = await findSimulationTurnNumber(simulationId);
  const reserveAccess = createReserveAccess(context.holderByCell, movement.relations, group.state_id);
  const orders = models.flatMap((unit) => {
    const unitTarget = targets ? targets.get(unit.id) : (gather && needsPath) || type === 'rebase' ? cell : null;
    const path = needsPath ? findHexPath(context.grid, unit.cell, unitTarget, reserveIds.has(unit.id) ? reserveAccess : isAllowed) : null;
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
        ...((reserveIds.has(unit.id) ? reserveExtra : orderExtra) ?? {})
      }
    };
  });
  if (isFollow) {
    const plan = planReserveFollow({ context, relations: movement.relations, stateId: group.state_id, cities, cell, rows: reserveRows });
    // Bez formationId: sporiji rezervni sastav ne usporava aktivne jedinice.
    plan.moves.forEach(({ row, city, path }) => orders.push({
      id: Number(row.id),
      order: {
        type: 'garrison', target: { cityId: city.id, cell: city.cell }, unitTarget: city.cell, path, formationId: null,
        issuedTurn, patrolIndex: 0, originCell: Number(row.map_cell), issuedBy, ...reserveExtra
      }
    }));
    result.air += plan.air;
    result.noPath += plan.noPath;
    result.reserveCities = countByCity(plan.moves);
  }
  if (!orders.length && !engagements.length && !result.noPath && result.air) throw orderError(AIR_ONLY_MESSAGE);
  if (result.noPath && !orders.length && !engagements.length) throw orderError(NO_PATH_MESSAGE);

  if (isPreview) return { ...result, orders, rows };
  if (engagements.length) await withdrawFromBattles(simulationId, engagements);
  const write = async () => {
    for (const entry of orders) {
      await run('UPDATE simulation_army_groups SET map_order = ?, move_progress = 0 WHERE id = ?;', [JSON.stringify(entry.order), entry.id]);
    }
  };
  await (isNested ? write() : withOrderTransaction(write));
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

export { cancelGroupOrder, issueGroupOrder };
