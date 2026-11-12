import { addBattleReinforcements, createSimulationBattle } from '../repositories/simulationBattleRepository.js';
import { concludeBattleOnRequest } from '../repositories/simulationBattleConclusionRepository.js';
import { findSimulationBattleDetail } from '../repositories/simulationBattleReadRepository.js';
import { withdrawBattleUnits } from '../repositories/simulationBattleWithdrawalRepository.js';
import { applyAutoDefense } from './multiplayer/battleAutoDefense.js';
import { getWarDetailRecord } from './simulationWarService.js';
import { notFoundError, validationError } from './warErrors.js';
import {
  ensureObjectPayload,
  normalizeIdList,
  normalizeRequiredText,
  parseOptionalPositiveInteger,
  parsePositiveInteger
} from './simulationWarValidation.js';

function normalizeBattleSide(value) {
  if (value !== 'attacker' && value !== 'defender') {
    throw validationError('Strana bitke mora biti "attacker" ili "defender".', 'invalid_battle_side');
  }

  return value;
}

function normalizeBattlePayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);
  const targetTerritory = parsePositiveInteger(payload.targetTerritory, 'Ciljana teritorija');
  const backlineTerritory = parsePositiveInteger(payload.backlineTerritory, 'Zaledje napadaca');

  if (targetTerritory > backlineTerritory) {
    throw validationError(
      'Ciljana teritorija ne sme biti veca od zaledja koje napadac stavlja u bitku.',
      'target_exceeds_backline'
    );
  }

  const attackerParticipantId = parsePositiveInteger(payload.attackerParticipantId, 'Vodeci napadac');
  const defenderParticipantId = parsePositiveInteger(payload.defenderParticipantId, 'Ciljana odbrambena drzava');

  if (attackerParticipantId === defenderParticipantId) {
    throw validationError('Napadac i odbrana ne mogu biti isti ucesnik.', 'leading_actors_equal');
  }

  return {
    name: normalizeRequiredText(payload.name, 'Naziv bitke', 120),
    attackerParticipantId,
    defenderParticipantId,
    attackerTerritorialStateId: parseOptionalPositiveInteger(
      payload.attackerTerritorialStateId,
      'Teritorijalni nosilac napadaca'
    ),
    defenderTerritorialStateId: parseOptionalPositiveInteger(
      payload.defenderTerritorialStateId,
      'Teritorijalni nosilac odbrane'
    ),
    targetTerritory,
    backlineTerritory,
    attackerGroupIds: normalizeIdList(payload.attackerGroupIds, 'Jedinice napadaca'),
    defenderGroupIds: normalizeIdList(payload.defenderGroupIds ?? [], 'Jedinice odbrane', { allowEmpty: true }),
    expectedVersion: parseOptionalPositiveInteger(payload.expectedVersion, 'Verzija rata'),
    mapPlacement: normalizeMapPlacement(payload.mapPlacement)
  };
}

function normalizeMapPlacement(value) {
  if (value === undefined || value === null) return null;
  const x = Number(value.x);
  const y = Number(value.y);
  if (!Number.isFinite(x) || !Number.isFinite(y)) {
    throw validationError('Izabrani deo granice na mapi je neispravan.', 'invalid_battle_map_placement');
  }
  const widthFactor = Number(value.widthFactor);
  return { x, y, widthFactor: Number.isFinite(widthFactor) ? widthFactor : null };
}

function normalizeReinforcementPayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);

  return {
    side: normalizeBattleSide(payload.side),
    groupIds: normalizeIdList(payload.groupIds, 'Jedinice pojacanja'),
    expectedVersion: parseOptionalPositiveInteger(payload.expectedVersion, 'Verzija bitke')
  };
}

function normalizeWithdrawalPayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);

  return {
    side: normalizeBattleSide(payload.side),
    groupIds: normalizeIdList(payload.groupIds, 'Jedinice za povlacenje'),
    expectedVersion: parsePositiveInteger(payload.expectedVersion, 'Verzija bitke')
  };
}

function normalizeConclusionPayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);

  return {
    role: normalizeBattleSide(payload.role),
    expectedVersion: parseOptionalPositiveInteger(payload.expectedVersion, 'Verzija bitke')
  };
}

function parseRouteIds(simulationIdValue, warIdValue, battleIdValue = null) {
  return {
    simulationId: parsePositiveInteger(simulationIdValue, 'ID simulacije'),
    warId: parsePositiveInteger(warIdValue, 'ID rata'),
    battleId: battleIdValue === null ? null : parsePositiveInteger(battleIdValue, 'ID bitke')
  };
}

async function getBattleDetailRecord(simulationIdValue, warIdValue, battleIdValue) {
  const { simulationId, warId, battleId } = parseRouteIds(simulationIdValue, warIdValue, battleIdValue);
  const detail = await findSimulationBattleDetail(simulationId, warId, battleId);

  if (!detail) {
    throw notFoundError('Bitka nije pronadjena u ovom ratu.', 'battle_not_found');
  }

  return detail;
}

// Stari model bitke (wizard sa izborom granice) vise nema HTTP rutu (REQ-SW-359); ostaje za interne i testne tokove.
async function createBattleRecord(simulationIdValue, warIdValue, payload, { playerId = null } = {}) {
  const { simulationId, warId } = parseRouteIds(simulationIdValue, warIdValue);
  const battlePayload = await applyAutoDefense(simulationId, warId, normalizeBattlePayload(payload), playerId);
  const battleId = await createSimulationBattle(simulationId, warId, battlePayload);
  const warDetail = await getWarDetailRecord(simulationId, warId);

  return { ...warDetail, createdBattleId: battleId };
}

async function addBattleReinforcementRecords(simulationIdValue, warIdValue, battleIdValue, payload) {
  const { simulationId, warId, battleId } = parseRouteIds(simulationIdValue, warIdValue, battleIdValue);
  await addBattleReinforcements(simulationId, warId, battleId, normalizeReinforcementPayload(payload));
  return getBattleDetailRecord(simulationId, warId, battleId);
}

async function withdrawBattleUnitRecords(simulationIdValue, warIdValue, battleIdValue, payload) {
  const { simulationId, warId, battleId } = parseRouteIds(simulationIdValue, warIdValue, battleIdValue);
  await withdrawBattleUnits(simulationId, warId, battleId, normalizeWithdrawalPayload(payload));
  return getBattleDetailRecord(simulationId, warId, battleId);
}

async function concludeBattleRecord(simulationIdValue, warIdValue, battleIdValue, payload) {
  const { simulationId, warId, battleId } = parseRouteIds(simulationIdValue, warIdValue, battleIdValue);
  await concludeBattleOnRequest(simulationId, warId, battleId, normalizeConclusionPayload(payload));
  return getBattleDetailRecord(simulationId, warId, battleId);
}

export {
  addBattleReinforcementRecords,
  concludeBattleRecord,
  createBattleRecord,
  getBattleDetailRecord,
  withdrawBattleUnitRecords
};
