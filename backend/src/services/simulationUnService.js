import { createUnArmy, createUnBudgetTransfer } from '../repositories/simulationUnBudgetRepository.js';
import { createUnImfLoan } from '../repositories/simulationUnImfLoanRepository.js';
import {
  closeUnMembershipRequestVoting,
  createUnMembershipRequest,
  endUnMembership,
  voteUnMembershipRequest
} from '../repositories/simulationUnMembershipRepository.js';
import {
  closeUnResolutionVoting,
  createUnResolution,
  revokeUnResolution,
  voteUnResolution
} from '../repositories/simulationUnResolutionRepository.js';
import { normalizeVoteValue } from '../repositories/simulationUnSharedRepository.js';
import { normalizeResolutionPayload, parsePositiveInteger } from './simulationUnResolutionValidation.js';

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

async function closeUnMembershipRequestRecord(simulationIdValue, requestIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const requestId = parsePositiveInteger(requestIdValue, 'ID UN zahteva');
  return closeUnMembershipRequestVoting(simulationId, requestId);
}

async function endUnMembershipRecord(simulationIdValue, stateIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID clanice');
  return endUnMembership(simulationId, stateId, { mode: payload?.mode });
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

async function closeUnResolutionRecord(simulationIdValue, resolutionIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const resolutionId = parsePositiveInteger(resolutionIdValue, 'ID UN rezolucije');
  return closeUnResolutionVoting(simulationId, resolutionId);
}

async function revokeUnResolutionRecord(simulationIdValue, resolutionIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const resolutionId = parsePositiveInteger(resolutionIdValue, 'ID UN rezolucije');
  return revokeUnResolution(simulationId, resolutionId);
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
  closeUnMembershipRequestRecord,
  closeUnResolutionRecord,
  createUnArmyRecord,
  createUnBudgetTransferRecord,
  createUnImfLoanRecord,
  createUnMembershipRequestRecord,
  createUnResolutionRecord,
  endUnMembershipRecord,
  revokeUnResolutionRecord,
  voteUnMembershipRequestRecord,
  voteUnResolutionRecord
};
