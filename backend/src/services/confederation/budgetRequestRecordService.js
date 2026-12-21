import {
  BUDGET_REQUEST, buildRecommendationRows, recommendRequestPots, resolveMemberDelegated
} from '../../../../shared/confederation/index.js';
import { all } from '../../config/database.js';
import { findLatestMemberBudgetRequest, listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { notFoundError, validationError } from '../warErrors.js';
import { loadUniversityStats, resolveMemberEducation } from './budgetRequestPayloadService.js';
import { loadExpenseSinceTurn, loadMemberActualSpending } from './budgetRequestSpendingService.js';

// Pregled budzetskih preporuka KF (REQ-SW-874, REQ-SW-878, REQ-SW-880, Issue #345/#351): za panel KF po republici
// preporucene kase, preporuka za obrazovanje, raspodjela, posljednja preporuka i da li je republika slijedi;
// za republiku posljednja preporuka njene KF.
const HISTORY_LIMIT = 12;

async function loadConfederation(simulationIdValue, stateIdValue) {
  const simulationId = Number(simulationIdValue);
  const stateId = Number(stateIdValue);
  const [row] = await all('SELECT id, name, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  if (!row) throw notFoundError('Država nije pronađena u ovoj simulaciji.', 'state_not_found');
  if (Number(row.is_confederation) !== 1) throw validationError('Budžetske zahtjeve šalje samo konfederacija.', 'not_confederation');
  return { simulationId, confederation: { id: Number(row.id), name: row.name } };
}

function summarizeRequest(request) {
  const { payload } = request;
  return {
    id: request.id,
    memberId: request.stateId,
    memberName: payload.memberName ?? null,
    status: request.status,
    createdTurn: request.createdTurn,
    resolvedTurn: request.resolvedTurn,
    pots: payload.pots ?? ['infrastructure', 'industry'],
    factors: payload.factors ?? {},
    kfCuts: payload.kfCuts ?? null,
    rows: payload.recommendedShares ? buildRecommendationRows(payload.baselineShares, payload.recommendedShares) : [],
    summary: request.summary ?? null,
    confederationName: payload.confederationName ?? null,
    contributionPercent: payload.contributionPercent ?? null,
    educationNote: payload.educationNote ?? null,
    note: payload.note ?? null,
    customShares: Boolean(payload.customShares),
    validUntilTurn: payload.validUntilTurn ?? null,
    checkTurn: payload.checkTurn ?? null,
    manual: Boolean(payload.manual),
    compliance: payload.compliance ?? null
  };
}

// Razlog zbog kojeg KF sada ne moze poslati novu preporuku republici (ili null). Nova preporuka zamjenjuje raniju.
function resolveBlockedReason(own, memberDelegated, turnNumber) {
  if (memberDelegated < BUDGET_REQUEST.minMemberDelegated) {
    return 'Republika daje KF bar 85% prihoda, pa nema šta da preuzme.';
  }
  if (own.some((entry) => entry.createdTurn === Number(turnNumber))) return 'Republika je već dobila preporuku u ovom potezu.';
  return null;
}

async function describeMember(member, { confederationId, requests, universityStats, turnNumber, expenseSinceTurn }) {
  const own = requests.filter((entry) => entry.stateId === member.stateId);
  const memberDelegated = resolveMemberDelegated(member.contributionPercent);
  const education = resolveMemberEducation(member, confederationId, universityStats);
  return {
    stateId: member.stateId,
    name: member.name,
    contributionPercent: member.contributionPercent,
    memberDelegated,
    universityControl: member.universityControl,
    rules: {
      unAllowed: Boolean(member.unAllowed),
      armyAllowed: Boolean(member.armyAllowed),
      armyLimit: member.armyLimit ?? null,
      universityControl: member.universityControl,
      foreignAutonomy: member.foreignAutonomy
    },
    education,
    recommendedPots: recommendRequestPots(education),
    shares: await loadBudgetShares(member.stateId),
    spending: await loadMemberActualSpending(member.stateId, turnNumber, expenseSinceTurn),
    blockedReason: resolveBlockedReason(own, memberDelegated, turnNumber),
    latest: own.length ? summarizeRequest(own[own.length - 1]) : null
  };
}

async function getConfederationBudgetRequestsRecord(simulationIdValue, stateIdValue) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const requests = await listConfederationBudgetRequests(simulationId, confederation.id);
  const context = {
    confederationId: confederation.id,
    requests,
    universityStats: await loadUniversityStats(simulationId),
    turnNumber,
    expenseSinceTurn: await loadExpenseSinceTurn(simulationId)
  };
  const members = [];
  for (const member of await listConfederationRules(simulationId, confederation.id)) members.push(await describeMember(member, context));
  return {
    confederation,
    turnNumber,
    members,
    history: requests.slice(-HISTORY_LIMIT).reverse().map(summarizeRequest)
  };
}

// Posljednja preporuka KF republici (Ekonomija republike, REQ-SW-880); recommendation = null kad je nema.
async function getMemberBudgetRecommendationRecord(simulationIdValue, stateIdValue) {
  const simulationId = Number(simulationIdValue);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const latest = await findLatestMemberBudgetRequest(simulationId, Number(stateIdValue));
  if (!latest) return { turnNumber, recommendation: null };
  const request = summarizeRequest(latest);
  return { turnNumber, recommendation: { ...request, active: request.validUntilTurn !== null && request.validUntilTurn >= turnNumber } };
}

export { getConfederationBudgetRequestsRecord, getMemberBudgetRecommendationRecord, loadConfederation, resolveBlockedReason };
