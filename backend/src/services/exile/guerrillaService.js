import { all } from '../../config/database.js';
import { isBaseBound } from '../../../../shared/movement/index.js';
import { runExclusive } from '../../middleware/writeMutex.js';
import { loadExileJurisdictions } from '../../repositories/exile/exileJurisdictionRepository.js';
import { listGuerrillaClashRows } from '../../repositories/exile/guerrillaClashRepository.js';
import { setGuerrillaFlags } from '../../repositories/exile/guerrillaRepository.js';
import { withTransaction } from '../../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError, validationError } from '../warErrors.js';
import { parsePositiveInteger } from '../simulationEconomyValidation.js';

// Gerilske jedinice vlade u egzilu (REQ-SW-698): pregled i oznaka po jedinici.

async function loadStateRow(simulationId, stateId) {
  const [row] = await all('SELECT id, name FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  if (!row) throw notFoundError('Drzava nije pronadjena u ovoj simulaciji.', 'state_not_found');
  return row;
}

async function listStateUnits(simulationId, stateId) {
  const rows = await all(
    `SELECT g.id, g.name, g.unit_type, g.map_cell, COALESCE(g.is_guerrilla, 0) AS is_guerrilla, a.id AS army_id, a.name AS army_name
     FROM simulation_army_groups g INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND a.state_id = ? AND a.is_allied_deployment = 0 AND g.group_type = 'unit' AND COALESCE(g.is_default, 0) = 0
     ORDER BY a.id ASC, g.id ASC;`,
    [simulationId, stateId]
  );
  return rows.filter((row) => !isBaseBound(row.unit_type)).map((row) => ({
    id: Number(row.id), name: row.name, armyId: Number(row.army_id), armyName: row.army_name, unitType: row.unit_type,
    isGuerrilla: Number(row.is_guerrilla) === 1, cell: row.map_cell === null ? null : Number(row.map_cell)
  }));
}

async function loadGuerrillaSituation(simulationId, stateId) {
  const { exileStateIds, jurisdictionOf } = await loadExileJurisdictions(simulationId);
  const isExile = exileStateIds.has(stateId);
  const jurisdictionId = isExile ? (jurisdictionOf.get(stateId) ?? null) : null;
  let reason = null;
  if (!isExile) reason = 'Gerila postoji samo dok je drzava vlada u egzilu (bez teritorije, prije ustanka).';
  else if (jurisdictionId === null) reason = 'Vlada u egzilu nema jurisdikciju: nijedna drzava nema stanovnike ove nacionalnosti.';
  const jurisdiction = jurisdictionId === null ? null : { stateId: jurisdictionId, name: (await loadStateRow(simulationId, jurisdictionId)).name };
  return { isExile, canUse: reason === null, reason, jurisdiction };
}

async function getGuerrillaRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  await loadStateRow(simulationId, stateId);
  return {
    ...(await loadGuerrillaSituation(simulationId, stateId)),
    units: await listStateUnits(simulationId, stateId),
    clashes: await listGuerrillaClashRows(simulationId, stateId)
  };
}

function readGroupIds(value) {
  if (!Array.isArray(value) || value.length === 0) throw validationError('Izaberi bar jednu jedinicu.', 'invalid_group_ids');
  return [...new Set(value.map((id) => parsePositiveInteger(id, 'Jedinica')))];
}

async function setGuerrillaRecord(simulationIdValue, stateIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const groupIds = readGroupIds(payload?.groupIds);
  const enabled = payload?.enabled !== false;
  return runExclusive(() => withTransaction(async () => {
    await loadStateRow(simulationId, stateId);
    const situation = await loadGuerrillaSituation(simulationId, stateId);
    if (enabled && !situation.canUse) throw conflictError(situation.reason, 'guerrilla_not_allowed');
    const own = new Set((await listStateUnits(simulationId, stateId)).map((unit) => unit.id));
    const foreign = groupIds.filter((id) => !own.has(id));
    if (foreign.length) throw validationError('Gerila moze biti samo kopnena jedinica vojske ove drzave.', 'guerrilla_unit_invalid');
    await setGuerrillaFlags(groupIds, enabled);
    return { groupIds, enabled };
  }));
}

// AI general vlade u egzilu oznacava sve kopnene jedinice svoje vojske (REQ-SW-701).
async function markArmyGuerrilla(simulationId, stateId, armyId) {
  const situation = await loadGuerrillaSituation(simulationId, stateId);
  if (!situation.canUse) return 0;
  const ids = (await listStateUnits(simulationId, stateId)).filter((unit) => unit.armyId === Number(armyId) && !unit.isGuerrilla)
    .map((unit) => unit.id);
  await setGuerrillaFlags(ids, true);
  return ids.length;
}

export { getGuerrillaRecord, markArmyGuerrilla, setGuerrillaRecord };
