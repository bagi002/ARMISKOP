import { all, run } from '../../config/database.js';
import { buildAirBase, listAirBases } from '../../repositories/airBases/airBaseRepository.js';
import { loadBattleRules, saveBattleRules } from '../../repositories/contactBattles/battleRulesRepository.js';
import { notFoundError, validationError } from '../warErrors.js';
import { normalizeRequiredText, parsePositiveInteger } from '../simulationWarValidation.js';

// Pravila bitaka (REQ-SW-358), vazduhoplovne baze (REQ-SW-357) i ime bitke (REQ-SW-353).
async function getBattleRulesRecord(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return { rules: await loadBattleRules(simulationId) };
}

async function updateBattleRulesRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  if (!payload || typeof payload !== 'object') throw validationError('Pravila bitaka moraju biti objekat.', 'invalid_battle_rules');
  const current = await loadBattleRules(simulationId);
  return { rules: await saveBattleRules(simulationId, { ...current, ...payload }) };
}

async function listAirBaseRecords(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return { airBases: await listAirBases(simulationId) };
}

async function buildAirBaseRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(payload?.stateId, 'Drzava');
  const cell = Number(payload?.cell);
  if (!Number.isInteger(cell) || cell < 0) throw validationError('Izaberi celiju na mapi.', 'invalid_air_base_cell');
  const airBase = await buildAirBase(simulationId, stateId, cell);
  return { airBase, airBases: await listAirBases(simulationId) };
}

async function renameBattleRecord(simulationIdValue, warIdValue, battleIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const warId = parsePositiveInteger(warIdValue, 'ID rata');
  const battleId = parsePositiveInteger(battleIdValue, 'ID bitke');
  const name = normalizeRequiredText(payload?.name, 'Naziv bitke', 120);
  const [row] = await all('SELECT id FROM simulation_battles WHERE simulation_id = ? AND war_id = ? AND id = ?;', [simulationId, warId, battleId]);
  if (!row) throw notFoundError('Bitka nije pronadjena u ovom ratu.', 'battle_not_found');
  await run('UPDATE simulation_battles SET name = ?, version = version + 1 WHERE id = ?;', [name, battleId]);
  return { battleId, name };
}

export { buildAirBaseRecord, getBattleRulesRecord, listAirBaseRecords, renameBattleRecord, updateBattleRulesRecord };
