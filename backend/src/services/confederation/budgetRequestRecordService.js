import {
  BUDGET_REQUEST, buildRecommendationRows, describeComplianceRows, describeUptake, evaluateBudgetCompliance, readCompliancePercent,
  recommendRequestPots, resolveMemberDelegated
} from '../../../../shared/confederation/index.js';
import { all } from '../../config/database.js';
import { findLatestMemberBudgetRequest, listConfederationBudgetRequests } from '../../repositories/confederation/budgetRequestRepository.js';
import { listConfederationRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { loadBudgetShares } from '../../repositories/simulationStateBudgetPotRepository.js';
import { notFoundError, validationError } from '../warErrors.js';
import { loadUniversityStats, resolveMemberEducation } from './budgetRequestPayloadService.js';
import { loadExpenseSinceTurn, loadMemberActualSpending } from './budgetRequestSpendingService.js';

// Pregled budzetskih preporuka KF (REQ-SW-874, REQ-SW-878, REQ-SW-880, REQ-SW-1498, Issue #345/#351/#1120): za panel KF
// po republici preporucene kase, preporuka za obrazovanje, raspodjela, posljednja preporuka i procenat ispunjenja;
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

// Konacna ocjena preporuke ili null; stari ishodi "slijedi / ne slijedi" citaju se kao procenat.
function storedFulfilment({ compliance }) {
  const percent = readCompliancePercent(compliance);
  if (percent === null) return null;
  const sums = compliance.target === undefined ? '' : `udio kasa ${compliance.baseline}% → ${compliance.current}% (preporuka ${compliance.target}%)`;
  return { percent, detail: compliance.rows ? describeComplianceRows(compliance.rows) : sums, final: true, turn: compliance.turn ?? null };
}

// Dok preporuka vazi, procenat prati sadasnju raspodjelu republike; poslije isteka ostaje konacna ocjena.
function resolveFulfilment(request, { turnNumber, shares }) {
  const { payload } = request;
  const stored = storedFulfilment(payload);
  if (!payload.baselineShares || Number(payload.validUntilTurn) < Number(turnNumber)) return stored;
  const { percent, rows } = evaluateBudgetCompliance(payload, shares);
  return {
    percent, detail: describeComplianceRows(rows), final: false,
    turn: stored || payload.checkTurn === undefined ? null : payload.checkTurn,
    waiting: !payload.uptake && request.createdTurn >= Number(turnNumber)
  };
}

function summarizeRequest(request, live = null) {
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
    superseded: Boolean(payload.compliance?.superseded),
    fulfilment: live ? resolveFulfilment(request, live) : storedFulfilment(payload),
    uptake: payload.uptake ? { ...payload.uptake, text: `${describeUptake(payload.uptake, payload.confederationName)}.` } : null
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
  const shares = await loadBudgetShares(member.stateId);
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
    shares,
    spending: await loadMemberActualSpending(member.stateId, turnNumber, expenseSinceTurn),
    blockedReason: resolveBlockedReason(own, memberDelegated, turnNumber),
    latest: own.length ? summarizeRequest(own[own.length - 1], { turnNumber, shares }) : null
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
  // Posljednja preporuka republici i u istoriji ima procenat prema sadasnjoj raspodjeli, dok ne dobije konacnu ocjenu.
  const latest = new Map(members.filter((member) => member.latest && !member.latest.superseded).map((member) => [member.latest.id, member.latest]));
  const history = requests.slice(-HISTORY_LIMIT).reverse().map((request) => {
    const summary = summarizeRequest(request);
    return summary.fulfilment ? summary : latest.get(request.id) ?? summary;
  });
  return { confederation, turnNumber, members, history };
}

// Posljednja preporuka KF republici (Ekonomija republike, REQ-SW-880); recommendation = null kad je nema.
async function getMemberBudgetRecommendationRecord(simulationIdValue, stateIdValue) {
  const simulationId = Number(simulationIdValue);
  const turnNumber = await findSimulationTurnNumber(simulationId);
  const latest = await findLatestMemberBudgetRequest(simulationId, Number(stateIdValue));
  if (!latest) return { turnNumber, recommendation: null };
  const shares = await loadBudgetShares(Number(stateIdValue));
  const request = summarizeRequest(latest, { turnNumber, shares });
  const active = request.validUntilTurn !== null && request.validUntilTurn >= turnNumber;
  // Dok preporuka vazi, kolona "Sada" prati sadasnju raspodjelu, ne onu pri slanju.
  const rows = active && request.rows.length ? buildRecommendationRows(shares, latest.payload.recommendedShares) : request.rows;
  return { turnNumber, recommendation: { ...request, rows, active } };
}

export { getConfederationBudgetRequestsRecord, getMemberBudgetRecommendationRecord, loadConfederation, resolveBlockedReason };
