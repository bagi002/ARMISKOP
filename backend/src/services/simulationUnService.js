import { createUnArmy, createUnBudgetTransfer } from '../repositories/simulationUnBudgetRepository.js';
import { proposeUnImfLoan, withdrawUnImfLoan } from '../repositories/simulationUnImfLoanRepository.js';
import {
  closeUnMembershipRequestVoting,
  createUnMembershipRequest,
  endUnMembership,
  voteUnMembershipRequest
} from '../repositories/simulationUnMembershipRepository.js';
import {
  closeUnResolutionVoting,
  createUnResolution,
  voteUnResolution
} from '../repositories/simulationUnResolutionRepository.js';
import { normalizeVoteValue } from '../repositories/simulationUnSharedRepository.js';
import { normalizeResolutionPayload, parsePositiveInteger } from './simulationUnResolutionValidation.js';

function normalizeVotePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci glasanja su neispravni.');
  }

  return {
    voterStateId: parsePositiveInteger(payload.voterStateId, 'ID članice koja glasa'),
    vote: normalizeVoteValue(payload.vote)
  };
}

async function createUnMembershipRequestRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(payload?.stateId, 'ID države kandidata');
  return createUnMembershipRequest(simulationId, { stateId });
}

async function voteUnMembershipRequestRecord(simulationIdValue, requestIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const requestId = parsePositiveInteger(requestIdValue, 'ID UN zahtjeva');
  return voteUnMembershipRequest(simulationId, requestId, normalizeVotePayload(payload));
}

async function closeUnMembershipRequestRecord(simulationIdValue, requestIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const requestId = parsePositiveInteger(requestIdValue, 'ID UN zahtjeva');
  return closeUnMembershipRequestVoting(simulationId, requestId);
}

async function endUnMembershipRecord(simulationIdValue, stateIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID članice');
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

async function createUnBudgetTransferRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const fromStateId = parsePositiveInteger(payload?.fromStateId, 'ID države pošiljaoca');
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

  const result = await createUnArmy(simulationId, { name });
  // AI general + ciljevi iz mandata odmah po kreiranju (REQ-SW-552).
  try {
    const { prepareUnArmyGenerals } = await import('./un/unArmyGeneralService.js');
    await prepareUnArmyGenerals(simulationId);
  } catch (error) {
    console.error('UN general nije uključen pri kreiranju vojske:', error);
  }
  return result;
}

// Predlog MMF kredita: bilo koja drzava predlaze kredit bilo kojoj drzavi; odobrava ga rezolucija (REQ-SW-257).
async function createUnImfLoanRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const proposerStateId = parsePositiveInteger(payload?.proposerStateId, 'ID države predlagača');
  const toStateId = parsePositiveInteger(payload?.toStateId, 'ID države korisnika');
  const principalAmount = Number(payload?.principalAmount);
  const interestPercent = Number(payload?.interestPercent);
  const installmentCount = parsePositiveInteger(payload?.installmentCount, 'Broj rata');

  if (!Number.isFinite(principalAmount) || principalAmount <= 0) {
    throw new Error('Glavnica MMF kredita mora biti pozitivan broj.');
  }

  if (!Number.isFinite(interestPercent) || interestPercent < 0) {
    throw new Error('Kamatna stopa MMF kredita mora biti broj veći ili jednak 0.');
  }

  return proposeUnImfLoan(simulationId, { proposerStateId, toStateId, principalAmount, interestPercent, installmentCount });
}

async function withdrawUnImfLoanRecord(simulationIdValue, loanIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const loanId = parsePositiveInteger(loanIdValue, 'ID MMF kredita');
  const proposerStateId = parsePositiveInteger(payload?.proposerStateId, 'ID države predlagača');
  return withdrawUnImfLoan(simulationId, loanId, proposerStateId);
}

async function contributePeacekeepingRecord(simulationIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const { contributePeacekeepingBattalion } = await import('./un/unPeacekeepingService.js');
  const result = await contributePeacekeepingBattalion(simulationId, payload);
  const { findSimulationById } = await import('../repositories/simulationRepository.js');
  const simulation = await findSimulationById(simulationId);
  return { ...simulation, peacekeepingContribution: result };
}

export {
  closeUnMembershipRequestRecord,
  closeUnResolutionRecord,
  contributePeacekeepingRecord,
  createUnArmyRecord,
  createUnBudgetTransferRecord,
  createUnImfLoanRecord,
  createUnMembershipRequestRecord,
  createUnResolutionRecord,
  endUnMembershipRecord,
  voteUnMembershipRequestRecord,
  voteUnResolutionRecord,
  withdrawUnImfLoanRecord
};
