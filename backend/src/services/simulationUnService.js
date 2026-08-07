import { createUnArmy, createUnBudgetTransfer } from '../repositories/simulationUnBudgetRepository.js';
import { createUnImfLoan } from '../repositories/simulationUnImfLoanRepository.js';
import { createUnMembershipRequest, voteUnMembershipRequest } from '../repositories/simulationUnMembershipRepository.js';
import { createUnResolution, voteUnResolution } from '../repositories/simulationUnResolutionRepository.js';
import { MARKET_CATEGORY_VALUES, normalizeBlockedCategories, normalizeConditionType, normalizeVoteValue } from '../repositories/simulationUnSharedRepository.js';

function parsePositiveInteger(value, label) {
  const normalizedValue = Number(value);

  if (!Number.isInteger(normalizedValue) || normalizedValue <= 0) {
    throw new Error(`${label} mora biti pozitivan ceo broj.`);
  }

  return normalizedValue;
}

function normalizeUnTaxPercent(value, label) {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const normalizedValue = Number(value);

  if (!Number.isFinite(normalizedValue) || normalizedValue < 0 || normalizedValue > 100) {
    throw new Error(`${label} mora biti broj u opsegu 0-100.`);
  }

  return normalizedValue;
}

function normalizeResolutionRestrictions(rawRestrictions, label) {
  const restrictions = rawRestrictions ?? {};

  return {
    marketPurchaseBan: Boolean(restrictions.marketPurchaseBan),
    blockedCategories: normalizeBlockedCategories(restrictions.blockedCategories),
    unTaxPercent: normalizeUnTaxPercent(restrictions.unTaxPercent, `${label} UN procenat`)
  };
}

function normalizeResolutionCondition(rawCondition) {
  const condition = rawCondition ?? {};
  const normalizedType = normalizeConditionType(condition.type);

  if (!normalizedType) {
    return {
      type: null,
      category: null,
      threshold: null
    };
  }

  const threshold = Number(condition.threshold);

  if (!Number.isFinite(threshold) || threshold < 0) {
    throw new Error('Uslov rezolucije mora imati validan prag (>= 0).');
  }

  if (normalizedType === 'category_quantity_max') {
    const normalizedCategory = String(condition.category ?? '').trim();

    if (!MARKET_CATEGORY_VALUES.includes(normalizedCategory)) {
      throw new Error('Uslov po kategoriji zahteva validnu kategoriju naoruzanja.');
    }

    return {
      type: normalizedType,
      category: normalizedCategory,
      threshold
    };
  }

  return {
    type: normalizedType,
    category: null,
    threshold
  };
}

function normalizeResolutionPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci UN rezolucije su neispravni.');
  }

  const title = payload.title?.trim();
  const description = payload.description?.trim();

  if (!title) {
    throw new Error('Naziv rezolucije je obavezan.');
  }

  if (!description) {
    throw new Error('Opis rezolucije je obavezan.');
  }

  const targetScope = payload.targetScope === 'state' ? 'state' : 'global';
  const targetStateId = targetScope === 'state' ? parsePositiveInteger(payload.targetStateId, 'Ciljna drzava') : null;
  const condition = normalizeResolutionCondition(payload.condition);

  return {
    title,
    description,
    proposerStateId: parsePositiveInteger(payload.proposerStateId, 'Predlagac rezolucije'),
    targetScope,
    targetStateId,
    baseRestrictions: normalizeResolutionRestrictions(payload.baseRestrictions, 'Osnovni'),
    condition,
    conditionalRestrictions: condition.type
      ? normalizeResolutionRestrictions(payload.conditionalRestrictions, 'Dodatni')
      : { marketPurchaseBan: false, blockedCategories: [], unTaxPercent: null }
  };
}

function normalizeVotePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci glasanja su neispravni.');
  }

  return {
    voterStateId: parsePositiveInteger(payload.voterStateId, 'ID clanice koja glasa'),
    vote: normalizeVoteValue(payload.vote)
  };
}

async function createUnMembershipRequestRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(payload?.stateId, 'ID drzave kandidata');
  return createUnMembershipRequest(simulationId, { stateId });
}

async function voteUnMembershipRequestRecord(simulationIdValue, requestIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const requestId = parsePositiveInteger(requestIdValue, 'ID UN zahteva');
  return voteUnMembershipRequest(simulationId, requestId, normalizeVotePayload(payload));
}

async function createUnResolutionRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  return createUnResolution(simulationId, normalizeResolutionPayload(payload));
}

async function voteUnResolutionRecord(simulationIdValue, resolutionIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const resolutionId = parsePositiveInteger(resolutionIdValue, 'ID UN rezolucije');
  return voteUnResolution(simulationId, resolutionId, normalizeVotePayload(payload));
}

async function createUnBudgetTransferRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const fromStateId = parsePositiveInteger(payload?.fromStateId, 'ID drzave posiljaoca');
  const amount = Number(payload?.amount);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new Error('Iznos transfera ka UN mora biti pozitivan broj.');
  }

  return createUnBudgetTransfer(simulationId, { fromStateId, amount });
}

async function createUnArmyRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const name = payload?.name?.trim();

  if (!name) {
    throw new Error('Naziv UN vojske je obavezan.');
  }

  return createUnArmy(simulationId, { name });
}

async function createUnImfLoanRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const toStateId = parsePositiveInteger(payload?.toStateId, 'ID ciljne clanice');
  const resolutionId = parsePositiveInteger(payload?.resolutionId, 'ID UN rezolucije');
  const principalAmount = Number(payload?.principalAmount);
  const interestPercent = Number(payload?.interestPercent);
  const installmentCount = parsePositiveInteger(payload?.installmentCount, 'Broj rata');

  if (!Number.isFinite(principalAmount) || principalAmount <= 0) {
    throw new Error('Glavnica MMF kredita mora biti pozitivan broj.');
  }

  if (!Number.isFinite(interestPercent) || interestPercent < 0) {
    throw new Error('Kamatna stopa MMF kredita mora biti broj veci ili jednak 0.');
  }

  return createUnImfLoan(simulationId, {
    toStateId,
    resolutionId,
    principalAmount,
    interestPercent,
    installmentCount
  });
}

export {
  createUnArmyRecord,
  createUnBudgetTransferRecord,
  createUnImfLoanRecord,
  createUnMembershipRequestRecord,
  createUnResolutionRecord,
  voteUnMembershipRequestRecord,
  voteUnResolutionRecord
};
