import { createSimulationWar } from '../repositories/simulationWarRepository.js';
import { addWarParticipants, updateWarDetails } from '../repositories/simulationWarParticipantRepository.js';
import { createPeaceAgreement } from '../repositories/simulationWarPeaceRepository.js';
import { findSimulationWarDetail } from '../repositories/simulationWarDetailReadRepository.js';
import { decorateWarDetail, decorateWarList } from './warHubService.js';
import { getUprisingMediationStatus } from './peace/uprisingMediationService.js';
import { returnInvalidDeploymentsSafely } from './alliedDeployment/deploymentReturnService.js';
import { listSimulationWars } from '../repositories/simulationWarReadRepository.js';
import { declareConfirmedWar, previewWarDeclaration } from './warDeclaration/warDeclarationService.js';
import { notFoundError, validationError } from './warErrors.js';
import {
  normalizeCeasefireDurationMonths,
  normalizePeaceAgreementType,
  normalizePeaceClauses
} from './simulationWarPeaceValidation.js';
import { normalizeOccupationDecisions, normalizeTerritorialPrinciple } from './simulationWarPeaceTerritoryValidation.js';
import {
  ensureObjectPayload,
  normalizeIdList,
  normalizeOptionalText,
  normalizeRequiredText,
  normalizeSideKey,
  parseOptionalPositiveInteger,
  parsePositiveInteger
} from './simulationWarValidation.js';

function normalizeSideNames(payload) {
  const sideAName = normalizeRequiredText(payload.sideAName || 'Strana A', 'Naziv strane A', 80);
  const sideBName = normalizeRequiredText(payload.sideBName || 'Strana B', 'Naziv strane B', 80);

  if (sideAName.localeCompare(sideBName, 'sr', { sensitivity: 'base' }) === 0) {
    throw validationError('Suprotstavljene strane moraju imati razlicite nazive.', 'side_names_equal');
  }

  return { sideAName, sideBName };
}

function normalizeWarPayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);
  const sideAParticipantIds = normalizeIdList(payload.sideAParticipantIds, 'Strana A');
  const sideBParticipantIds = normalizeIdList(payload.sideBParticipantIds, 'Strana B');
  const sideAIds = new Set(sideAParticipantIds);

  if (sideBParticipantIds.some((stateId) => sideAIds.has(stateId))) {
    throw validationError('Isti ucesnik ne moze biti na obe strane rata.', 'participant_on_both_sides');
  }

  return {
    name: normalizeRequiredText(payload.name, 'Naziv rata', 120),
    ...normalizeSideNames(payload),
    sideAParticipantIds,
    sideBParticipantIds
  };
}

function normalizeWarUpdatePayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);

  return {
    name: normalizeRequiredText(payload.name, 'Naziv rata', 120),
    ...normalizeSideNames(payload),
    expectedVersion: parseOptionalPositiveInteger(payload.expectedVersion, 'Verzija rata')
  };
}

function normalizeParticipantPayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);

  return {
    side: normalizeSideKey(payload.side, 'Strana rata'),
    participantIds: normalizeIdList(payload.participantIds, 'Novi ucesnici'),
    expectedVersion: parseOptionalPositiveInteger(payload.expectedVersion, 'Verzija rata')
  };
}

function normalizePeacePayload(payloadValue) {
  const payload = ensureObjectPayload(payloadValue);
  const scope = normalizePeaceAgreementType(payload.type ?? payload.scope);

  return {
    name: normalizeRequiredText(payload.name, 'Naziv sporazuma', 120),
    description: normalizeOptionalText(payload.description, 'Opis sporazuma', 1000),
    scope,
    ...(payload.secessionOutcome ? { secessionOutcome: payload.secessionOutcome } : {}),
    signatoryParticipantIds: normalizeIdList(payload.signatoryParticipantIds, 'Potpisnici'),
    exitingParticipantIds:
      scope === 'comprehensive' || scope === 'ceasefire'
        ? []
        : normalizeIdList(payload.exitingParticipantIds, 'Ucesnici koji izlaze iz rata'),
    ceasefireDurationMonths:
      scope === 'ceasefire' ? normalizeCeasefireDurationMonths(payload.ceasefireDurationMonths) : null,
    clauses: normalizePeaceClauses(payload.clauses),
    territorialPrinciple: normalizeTerritorialPrinciple(payload.territorialPrinciple ?? (payload.secessionOutcome ? 'status_quo_ante' : null), scope),
    occupationDecisions: normalizeOccupationDecisions(payload.occupationDecisions, scope),
    expectedVersion: parseOptionalPositiveInteger(payload.expectedVersion, 'Verzija rata')
  };
}

async function listWarRecords(simulationIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const snapshot = await listSimulationWars(simulationId);

  if (!snapshot) {
    throw notFoundError('Simulacija nije pronadjena.', 'simulation_not_found');
  }

  // Ratni hub (REQ-SW-610): otvoreni pregovori o miru po ratu.
  return decorateWarList(simulationId, snapshot);
}

async function getWarDetailRecord(simulationIdValue, warIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const warId = parsePositiveInteger(warIdValue, 'ID rata');
  const detail = await findSimulationWarDetail(simulationId, warId);

  if (!detail) {
    throw notFoundError('Rat nije pronadjen u ovoj simulaciji.', 'war_not_found');
  }

  // Ratni hub (REQ-SW-610): posljednja runda svake bitke.
  return { ...await decorateWarDetail(detail), uprisingMediation: await getUprisingMediationStatus(simulationId, warId) };
}

async function createWarRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const war = normalizeWarPayload(payload);
  // Potvrda sa pregledom (REQ-SW-1392) vazi samo za stanje koje je igrac vidio; GM obrazac nema pregled.
  const warId = payload.previewKey ? await declareConfirmedWar(simulationId, war, String(payload.previewKey)) : await createSimulationWar(simulationId, war);
  // Objava rata saveznicima prekida savez, pa se poslate jedinice odmah vracaju (REQ-SW-940).
  await returnInvalidDeploymentsSafely(simulationId);
  return { ...await listWarRecords(simulationId), createdWarId: warId };
}

// Pregled objave rata: nazivi se jos ne traze, jer ih server tek predlaze.
async function previewWarRecord(simulationIdValue, payloadValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return previewWarDeclaration(simulationId, normalizeWarPayload({ ...ensureObjectPayload(payloadValue), name: 'Pregled', sideAName: 'A', sideBName: 'B' }));
}

async function updateWarRecord(simulationIdValue, warIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const warId = parsePositiveInteger(warIdValue, 'ID rata');
  await updateWarDetails(simulationId, warId, normalizeWarUpdatePayload(payload));
  return getWarDetailRecord(simulationId, warId);
}

async function addWarParticipantRecords(simulationIdValue, warIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const warId = parsePositiveInteger(warIdValue, 'ID rata');
  await addWarParticipants(simulationId, warId, normalizeParticipantPayload(payload));
  await returnInvalidDeploymentsSafely(simulationId);
  return getWarDetailRecord(simulationId, warId);
}

async function createPeaceAgreementRecord(simulationIdValue, warIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const warId = parsePositiveInteger(warIdValue, 'ID rata');
  await createPeaceAgreement(simulationId, warId, normalizePeacePayload(payload));
  return getWarDetailRecord(simulationId, warId);
}

export {
  addWarParticipantRecords,
  createPeaceAgreementRecord,
  createWarRecord,
  getWarDetailRecord,
  listWarRecords,
  normalizeParticipantPayload,
  normalizePeacePayload,
  normalizeWarPayload,
  previewWarRecord,
  updateWarRecord
};
