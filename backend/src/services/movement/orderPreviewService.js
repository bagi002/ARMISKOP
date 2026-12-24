import { resolveArrivalTurns, resolveFormationSpeed, resolveReserveSpeedFactor, resolveUnitSpeed } from '../../../../shared/movement/index.js';
import { resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { issueGroupOrder } from '../../repositories/movement/unitOrderRepository.js';

// Trajanje puta prije klika na cilj (REQ-SW-1436). Računa ga isti postupak koji izdaje naređenje, samo bez
// upisa, pa broj poteza i razlog odbijanja ne mogu odstupiti od naređenja koje igrač zatim da.
function readPayload(query) {
  const number = (value) => (value === undefined || value === '' ? undefined : Number(value));
  const cells = String(query.patrolCells ?? '').split(',').filter(Boolean).map(Number);
  const payload = {
    type: query.type,
    targetCell: number(query.targetCell),
    targetCityId: number(query.targetCityId),
    targetGroupId: number(query.targetGroupId),
    targetBattleId: number(query.targetBattleId),
    targetBaseId: number(query.targetBaseId),
    patrolCells: cells.length ? cells : undefined
  };
  return Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined));
}

// Formacija ide brzinom najsporije jedinice, a rezervni sastav duplo sporije, kao u obračunu poteza.
function resolveTurns({ orders, rows }) {
  const rowById = new Map(rows.map((row) => [Number(row.id), row]));
  const zones = resolveGroupZones(rows);
  const typeOf = ({ id }) => rowById.get(id)?.unit_type;
  const formationSpeed = resolveFormationSpeed(orders.filter(({ order }) => order.formationId !== null).map(typeOf));
  const turns = orders.filter(({ order }) => order.type !== 'hold').map((entry) => {
    if (entry.order.type === 'rebase') return 1;
    const base = entry.order.formationId === null ? resolveUnitSpeed(typeOf(entry)) : formationSpeed;
    return resolveArrivalTurns(entry.order.path.length, base * resolveReserveSpeedFactor(resolveGroupZone(zones, entry.id))).length;
  });
  return turns.length ? Math.max(...turns) : null;
}

async function previewGroupOrder(simulationId, armyId, groupId, query) {
  const { orders, rows, noPath } = await issueGroupOrder(Number(simulationId), Number(armyId), Number(groupId), readPayload(query), {
    issuedBy: 'player', isPreview: true
  });
  return { turns: resolveTurns({ orders, rows }), noPath };
}

export { previewGroupOrder };
