import { createSimulationState, deleteSimulationState, updateSimulationState } from '../repositories/simulationStateRepository.js';

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan ceo broj.`);
  }

  return parsed;
}

function normalizeStateType(typeValue) {
  if (typeValue === undefined || typeValue === null || typeValue === '') {
    return 'standard';
  }

  if (typeValue !== 'standard' && typeValue !== 'confederation') {
    throw new Error('Tip drzave mora biti "standard" ili "confederation".');
  }

  return typeValue;
}

function normalizeMemberBudgets(memberBudgets) {
  if (memberBudgets === undefined || memberBudgets === null) {
    return [];
  }

  if (!Array.isArray(memberBudgets)) {
    throw new Error('Clanice konfederacije moraju biti prosledjene kao lista.');
  }

  return memberBudgets.map((memberDraft, index) => {
    const rowNumber = index + 1;
    const stateId = parsePositiveInteger(memberDraft.stateId, `ID clanice #${rowNumber}`);
    const contributionPercent = Number(memberDraft.contributionPercent);

    if (!Number.isFinite(contributionPercent) || contributionPercent < 0 || contributionPercent > 100) {
      throw new Error(`Procenat doprinosa clanice #${rowNumber} mora biti izmedju 0 i 100.`);
    }

    return {
      stateId,
      contributionPercent
    };
  });
}

function normalizeStatePayload(payload, options = { allowType: true }) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci drzave su neispravni.');
  }

  const normalizedName = payload.name?.trim();

  if (!normalizedName) {
    throw new Error('Naziv drzave je obavezan.');
  }

  const type = options.allowType ? normalizeStateType(payload.type) : undefined;
  const memberBudgets = normalizeMemberBudgets(payload.memberBudgets);

  if (type === 'standard' && memberBudgets.length > 0) {
    throw new Error('Obicna drzava ne moze imati clanice konfederacije.');
  }

  if (options.allowType) {
    return {
      name: normalizedName,
      type,
      memberBudgets
    };
  }

  return {
    name: normalizedName,
    memberBudgets
  };
}

async function createSimulationStateRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const normalizedPayload = normalizeStatePayload(payload, { allowType: true });
  return createSimulationState(simulationId, normalizedPayload);
}

async function updateSimulationStateRecord(simulationIdValue, stateIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const normalizedPayload = normalizeStatePayload(payload, { allowType: false });

  return updateSimulationState(simulationId, stateId, normalizedPayload);
}

async function deleteSimulationStateRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');

  return deleteSimulationState(simulationId, stateId);
}

export { createSimulationStateRecord, deleteSimulationStateRecord, updateSimulationStateRecord };
