import { isBaseBound } from '../../../../shared/movement/index.js';
import { ARMY_ZONE, resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { orderError } from './orderTargetResolver.js';
import { isPositionedUnit, listMovementGroupRows, parseOrder } from './unitPositionRepository.js';

// Jedinice grupe koje primaju naredjenje (REQ-SW-347, REQ-SW-495, REQ-SW-949).
const AIR_ONLY_MESSAGE = 'Vazduhoplovne i helikopterske jedinice stoje u bazi; koristi "Premjesti u bazu".';
const NO_PATH_MESSAGE = 'Nema puta do cilja po teritoriji na koju vojska smije.';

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
  // Naredjenje dobijaju jedinice van rezervnog sastava (REQ-SW-495); rezervni sastav (reserveRows) uz naredjenje
  // igraca ide u svoj grad (REQ-SW-949).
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
  return { rows, group, units: free, reserveOnly, reserveRows: placed.filter((row) => !active.includes(row) && !parseOrder(row.map_order)?.forced), forcedCount: forced.length };
}

function pickMovers(type, units) {
  const airborne = units.filter((row) => isBaseBound(row.unit_type));
  const ground = units.filter((row) => !isBaseBound(row.unit_type));
  if (type === 'join_battle' && airborne.length) return ground;
  if (type === 'rebase') {
    if (!airborne.length) throw orderError('"Premjesti u bazu" vazi za vazduhoplovne i helikopterske jedinice.');
    return airborne;
  }
  if (!ground.length) throw orderError(AIR_ONLY_MESSAGE);
  return ground;
}

export { AIR_ONLY_MESSAGE, NO_PATH_MESSAGE, loadOrderGroup, pickMovers };
