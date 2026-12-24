import { createSimulationState, deleteSimulationState, updateSimulationState } from '../repositories/simulationStateRepository.js';
import { ensureStateNotAtWar } from '../repositories/simulationBattleLockRepository.js';
import {
  normalizeMemberBudgets,
  normalizeNewConfederationMemberDrafts,
  normalizeStateName,
  normalizeStateType,
  parsePositiveInteger
} from './simulationStatePayload.js';
import { normalizeAnchors, normalizeOptionalColor } from './simulationMapPayload.js';

function normalizeCreateStatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci države su neispravni.');
  }

  const normalizedName = normalizeStateName(payload.name);
  const type = normalizeStateType(payload.type);
  const memberBudgets = normalizeMemberBudgets(payload.memberBudgets);

  if (type === 'standard' && memberBudgets.length > 0) {
    throw new Error('Obična država ne može imati članice konfederacije.');
  }

  return {
    name: normalizedName,
    type,
    memberBudgets,
    nationalityId: payload.nationalityId,
    color: normalizeOptionalColor(payload.color)
  };
}

function normalizeUpdateStatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci države su neispravni.');
  }

  const type = payload.type === undefined ? undefined : normalizeStateType(payload.type);
  const memberBudgets = normalizeMemberBudgets(payload.memberBudgets, { optionalSkip: true });
  const conversionMembers = normalizeNewConfederationMemberDrafts(payload.conversionMembers, {
    required: false,
    labelPrefix: 'Nova članica konfederacije'
  });

  if (type === 'standard' && memberBudgets !== null && memberBudgets.length > 0) {
    throw new Error('Obična država ne može imati članice konfederacije.');
  }

  if (conversionMembers.length > 0 && type !== 'confederation') {
    throw new Error('Nove članice se mogu proslijediti samo pri pretvaranju države u konfederaciju.');
  }

  return {
    name: normalizeStateName(payload.name),
    type,
    memberBudgets,
    conversionMembers: conversionMembers.map((member, index) => ({
      ...member,
      color: normalizeOptionalColor(payload.conversionMembers?.[index]?.color, 'Boja članice')
    })),
    conversionMapAnchors: normalizeAnchors(payload.conversionMapAnchors),
    color: normalizeOptionalColor(payload.color)
  };
}

async function createSimulationStateRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const normalizedPayload = normalizeCreateStatePayload(payload);
  return createSimulationState(simulationId, normalizedPayload);
}

async function updateSimulationStateRecord(simulationIdValue, stateIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');
  const normalizedPayload = normalizeUpdateStatePayload(payload);

  return updateSimulationState(simulationId, stateId, normalizedPayload);
}

async function deleteSimulationStateRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID države');

  await ensureStateNotAtWar(stateId, 'Brisanje države');

  return deleteSimulationState(simulationId, stateId);
}

export { createSimulationStateRecord, deleteSimulationStateRecord, updateSimulationStateRecord };
