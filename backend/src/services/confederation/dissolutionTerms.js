import { isNameTaken } from '../../../../shared/naming/index.js';
import { all } from '../../config/database.js';
import { validationError } from '../warErrors.js';

const MAX_CLAUSES_LENGTH = 4000;
const MAX_NAME_LENGTH = 100;

function requireValid(condition, message) {
  if (!condition) throw validationError(message, 'invalid_dissolution_terms');
}

function readList(payload, key) {
  const list = payload[key] ?? [];
  requireValid(Array.isArray(list) && list.every((entry) => entry && typeof entry === 'object'), 'Raspodjela mora biti spisak stavki.');
  return list;
}

function uniqueBy(rows, getKey) {
  requireValid(new Set(rows.map(getKey)).size === rows.length, 'Ista stavka je navedena više puta.');
  return rows;
}

function resolveDissolutionTerms(payload, members, inventory) {
  requireValid(payload && typeof payload === 'object', 'Nedostaju uslovi raspuštanja.');
  const ids = new Set(members.map(({ stateId }) => stateId));
  const member = (value) => {
    requireValid(Number.isSafeInteger(value) && ids.has(value), 'Primalac mora biti članica konfederacije.');
    return value;
  };
  const successorId = member(payload.successorId);
  const treasury = uniqueBy(readList(payload, 'treasury').map(({ memberId, percent }) => {
    requireValid(Number.isInteger(percent) && percent >= 0 && percent <= 100, 'Udjeli trezora moraju biti cijeli procenti od 0 do 100.');
    return { memberId: member(memberId), percent };
  }), ({ memberId }) => memberId).filter(({ percent }) => percent > 0);
  const assignedPercent = treasury.reduce((sum, row) => sum + row.percent, 0);
  requireValid(assignedPercent <= 100, 'Zbir udjela u trezoru ne može preći 100%.');

  const existingId = (id, map, message) => {
    requireValid(Number.isSafeInteger(id) && map.has(id), message);
    return id;
  };
  const byId = (rows) => new Map(rows.map((row) => [row.id, row]));
  const armyOf = byId(inventory.armies);
  const unitOf = byId(inventory.units);
  const weaponOf = byId(inventory.weapons);
  const armies = uniqueBy(readList(payload, 'armies').map(({ id, memberId, name = '' }) => {
    const armyId = existingId(id, armyOf, 'Izabrana vojska više nije savezna.');
    requireValid(typeof name === 'string' && name.trim().length <= MAX_NAME_LENGTH, 'Naziv vojske može imati najviše 100 znakova.');
    return { id: armyId, memberId: member(memberId), name: name.trim() || armyOf.get(armyId).name };
  }), ({ id }) => id);

  const units = uniqueBy(readList(payload, 'units').map(({ id, memberId }) => ({
    id: existingId(id, unitOf, 'Izabrana jedinica više nije dostupna.'), memberId: member(memberId)
  })), ({ id }) => id);
  const quantities = new Map();
  const weapons = uniqueBy(readList(payload, 'weapons').map(({ id, memberId, quantity }) => {
    existingId(id, weaponOf, 'Izabrana zaliha oružja više nije dostupna.');
    requireValid(Number.isSafeInteger(quantity) && quantity > 0, 'Količina oružja mora biti pozitivan cijeli broj.');
    const total = (quantities.get(id) ?? 0) + quantity;
    requireValid(total <= weaponOf.get(id).quantity, 'Raspodjela premašuje količinu u saveznoj zalihi.');
    quantities.set(id, total);
    return { id, memberId: member(memberId), quantity };
  }), ({ id, memberId }) => `${id}:${memberId}`);
  const keys = new Set(inventory.obligations.map(({ kind, id }) => `${kind}:${id}`));
  const obligations = uniqueBy(readList(payload, 'obligations').map(({ kind, id, memberId }) => {
    requireValid(Number.isSafeInteger(id) && keys.has(`${kind}:${id}`), 'Izabrana obaveza više nije aktivna.');
    return { kind, id, memberId: member(memberId) };
  }), ({ kind, id }) => `${kind}:${id}`);
  const clauses = payload.clauses ?? '';
  requireValid(typeof clauses === 'string' && clauses.trim().length <= MAX_CLAUSES_LENGTH, 'Dodatne odredbe mogu imati do 4.000 znakova.');
  return { successorId, treasury, armies, units, weapons, obligations, clauses: clauses.trim() };
}

async function validateDissolutionArmyNames(simulationId, assignments) {
  if (!assignments.length) return;
  const rows = await all('SELECT id, name FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
  const names = new Map(rows.map(({ id, name }) => [id, name]));
  const changes = assignments.filter(({ id, name }) => names.get(id) !== name);
  for (const { id, name } of changes) names.set(id, name);
  for (const { id, name } of changes) {
    requireValid(!isNameTaken(name, [...names].filter(([other]) => other !== id).map(([, value]) => value)),
      'Dogovoreni naziv vojske već postoji u simulaciji.');
  }
}

export { resolveDissolutionTerms, validateDissolutionArmyNames };
