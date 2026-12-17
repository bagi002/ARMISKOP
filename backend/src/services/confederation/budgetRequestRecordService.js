import {
  BUDGET_REQUEST, countBudgetRequestMisses, recommendRequestPots, resolveMemberDelegated
} from '../../../../shared/confederation/index.js';
import { PENDING_DECISION_STATUS } from '../../../../shared/government/index.js';
import { all } from '../../config/database.js';
import { listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { notFoundError, validationError } from '../warErrors.js';
import { loadUniversityStats, resolveMemberEducation } from './budgetRequestPayloadService.js';

// Pregled budzetskih zahtjeva KF za panel konfederacije (REQ-SW-874, REQ-SW-878, Issue #345): po republici
// preporucene kase, preporuka za obrazovanje, raspodjela, posljednji zahtjev, ispunjenje i niz oglusivanja.
const HISTORY_LIMIT = 12;

async function loadConfederation(simulationIdValue, stateIdValue) {
  const simulationId = Number(simulationIdValue);
  const stateId = Number(stateIdValue);
  const [row] = await all('SELECT id, name, is_confederation FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  if (!row) throw notFoundError('Drzava nije pronadjena u ovoj simulaciji.', 'state_not_found');
  if (Number(row.is_confederation) !== 1) throw validationError('Budzetske zahtjeve salje samo konfederacija.', 'not_confederation');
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
    educationNote: payload.educationNote ?? null,
    validUntilTurn: payload.validUntilTurn ?? null,
    checkTurn: payload.checkTurn ?? null,
    manual: Boolean(payload.manual),
    compliance: payload.compliance ?? null
  };
}

// Razlog zbog kojeg KF sada ne moze poslati nov zahtjev republici (ili null).
function resolveBlockedReason(own, memberDelegated, turnNumber) {
  if (memberDelegated < BUDGET_REQUEST.minMemberDelegated) {
    return 'Republika daje KF bar 85% prihoda, pa nema sta da preuzme.';
  }
  if (own.some((entry) => entry.status === PENDING_DECISION_STATUS.PENDING)) return 'Republika jos nije odgovorila na prethodni zahtjev.';
  if (own.some((entry) => entry.createdTurn === Number(turnNumber))) return 'Republika je vec dobila zahtjev u ovom potezu.';
  const checking = own.find((entry) => entry.status === PENDING_DECISION_STATUS.CONFIRMED
    && entry.payload.baselineShares && !entry.payload.compliance);
  return checking ? `Prihvacen zahtjev se provjerava u potezu ${checking.payload.checkTurn}; nov zahtjev tek poslije provjere.` : null;
}

async function describeMember(member, { confederationId, requests, universityStats, turnNumber }) {
  const own = requests.filter((entry) => entry.stateId === member.stateId);
  const memberDelegated = resolveMemberDelegated(member.contributionPercent);
  const education = resolveMemberEducation(member, confederationId, universityStats);
  return {
    stateId: member.stateId,
    name: member.name,
    contributionPercent: member.contributionPercent,
    memberDelegated,
    universityControl: member.universityControl,
    education,
    recommendedPots: recommendRequestPots(education),
    shares: await loadBudgetShares(member.stateId),
    missStreak: countBudgetRequestMisses(own),
    blockedReason: resolveBlockedReason(own, memberDelegated, turnNumber),
    latest: own.length ? summarizeRequest(own[own.length - 1]) : null
  };
}

async function getConfederationBudgetRequestsRecord(simulationIdValue, stateIdValue) {
  const { simulationId, confederation } = await loadConfederation(simulationIdValue, stateIdValue);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const requests = await listConfederationBudgetRequests(simulationId, confederation.id);
  const context = { confederationId: confederation.id, requests, universityStats: await loadUniversityStats(simulationId), turnNumber };
  const members = [];
  for (const member of await listConfederationRules(simulationId, confederation.id)) members.push(await describeMember(member, context));
  return {
    confederation,
    turnNumber,
    members,
    history: requests.slice(-HISTORY_LIMIT).reverse().map(summarizeRequest)
  };
}

export { getConfederationBudgetRequestsRecord, loadConfederation, resolveBlockedReason };
