import { FORM_STATE_HOST_DESIRE, planFormStateKinAction, uprisingShareForGoal } from '../../../../shared/government/formStateKinPolicy.js';
import { SPONSORED_UPRISING_SHARE } from '../../../../shared/economy/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findConfederationOfState } from '../../repositories/confederationMembershipRepository.js';
import { all } from '../../config/database.js';
import { listActiveStateGoals } from '../../repositories/government/nationalGoalRepository.js';
import { loadSponsorFunding } from '../../repositories/nationality/kinMovementRepository.js';
import { loadFinanceState } from '../finance/financeContext.js';
import {
  foundExileGovernment,
  fundExileGovernment,
  launchSponsoredUprising
} from '../kinSupport/kinGovernmentService.js';
import { loadKinSituation, loadSponsor } from '../kinSupport/kinSupportContext.js';
import { assertHostCandidate, listHostCandidates } from '../kinSupport/kinHostCandidates.js';
import { listAiControlledStateIds, usesAiStates } from '../multiplayer/aiStateControl.js';
import { loadUprisingContext } from '../simulationUprisingService.js';
import { refreshCompletedGoals } from './nationalGoalBiasService.js';
import { loadExileActionFilter } from '../exile/scenarioExileAiGate.js';

// AI potjera form_state / protect_kin preko kin vlade u egzilu (REQ-SW-705).
// Jedna akcija po drzavi po potezu; igrac-kontrolisane drzave se preskacu.

async function listCandidateStateIds(simulationId) {
  const rows = await all(
    `SELECT id, player_id, is_un_entity, is_confederation FROM simulation_states
     WHERE simulation_id = ? AND absorbed_into_state_id IS NULL;`,
    [simulationId]
  );
  const driven = await usesAiStates(simulationId)
    ? await listAiControlledStateIds(simulationId)
    : new Set(rows.filter((row) => row.player_id == null).map((row) => Number(row.id)));
  return rows
    .filter((row) => Number(row.is_un_entity) !== 1 && driven.has(Number(row.id)))
    .map((row) => Number(row.id));
}

async function loadStateNameKeys(simulationId) {
  const rows = await all(
    `SELECT name FROM simulation_states
     WHERE simulation_id = ? AND COALESCE(absorbed_into_state_id, 0) = 0;`,
    [simulationId]
  );
  return new Set(rows.map((row) => String(row.name).toLocaleLowerCase('sr')));
}

// Domacin je spreman kada nije u sponzorovoj KF ili kada kao clanica vec tezi izlasku (>= 70).
async function loadReadyHostIds(simulationId, stateId, hostIds) {
  const sponsorConfederationId = (await findConfederationOfState(simulationId, stateId))?.id ?? null;
  const ready = new Set();
  for (const hostId of hostIds) {
    const rules = await findMemberRules(simulationId, hostId);
    const sameFederation = rules && sponsorConfederationId !== null && Number(rules.confederationStateId) === Number(sponsorConfederationId);
    if (!sameFederation || Number(rules.independenceDesire) >= FORM_STATE_HOST_DESIRE) ready.add(Number(hostId));
  }
  return ready;
}

// Sve vlade u egzilu koje drzava vodi, sa dosadasnjim uplatama i metama ustanka (REQ-SW-950).
async function loadExileMovements(simulationId, stateId, situation, goals) {
  const directed = situation.movements.filter((movement) => movement.isExile && movement.canDirect);
  if (!directed.length) return [];
  const funding = await loadSponsorFunding(simulationId, stateId);
  const nameKey = (name) => String(name ?? '').trim().toLocaleLowerCase('sr');
  const result = [];
  for (const movement of directed) {
    const goal = goals.find((entry) => entry.kind === 'form_state' && nameKey(entry.params?.formedStateName) === nameKey(movement.name));
    let uprisingTargets = [];
    try {
      const baseShare = goal ? uprisingShareForGoal(goal) : SPONSORED_UPRISING_SHARE;
      uprisingTargets = (await loadUprisingContext(simulationId, movement.id, { baseShare })).targets;
    } catch {
      uprisingTargets = [];
    }
    result.push({
      id: movement.id, name: movement.name, hostStateId: movement.hostStateId, funded: funding.get(movement.id) ?? 0, uprisingTargets
    });
  }
  return result;
}

async function planForState(simulationId, stateId) {
  const goals = await refreshCompletedGoals(simulationId, stateId);
  if (!goals.some((goal) => goal.kind === 'form_state' || goal.kind === 'protect_kin')) return null;
  let sponsor;
  try {
    sponsor = await loadSponsor(simulationId, stateId);
  } catch {
    return null;
  }
  const situation = await loadKinSituation(simulationId, sponsor);
  const hosts = await listHostCandidates(simulationId, sponsor, situation.foreignCities);
  const finance = await loadFinanceState(simulationId, stateId);
  const foreignBalance = finance?.foreignBalance ?? 0;
  const foreignMandatory = finance?.foreignMandatory ?? 0;
  const movements = await loadExileMovements(simulationId, stateId, situation, goals);
  // Scenarijska AI pravila (REQ-SW-1279): finansiranje i ustanak samo kada scenario dozvoljava.
  const hostIds = [
    ...goals.filter((goal) => goal.kind === 'form_state').map((goal) => goal.params?.hostStateId),
    ...movements.flatMap((movement) => [movement.hostStateId, ...movement.uprisingTargets.map((target) => target.stateId)])
  ];
  return planFormStateKinAction({
    isActionAllowed: await loadExileActionFilter(simulationId, stateId, hostIds, ['fund', 'uprising']),
    goals,
    stateNameKeys: await loadStateNameKeys(simulationId),
    foundBlocker: situation.foundBlocker,
    movements,
    foreignBalance,
    foreignMandatory,
    hostCandidates: hosts,
    readyHostIds: await loadReadyHostIds(simulationId, stateId, [
      ...goals.filter((goal) => goal.kind === 'form_state').map((goal) => Number(goal.params?.hostStateId)),
      ...movements.map((movement) => Number(movement.hostStateId))
    ].filter((id) => Number.isInteger(id) && id > 0))
  });
}

async function executeAction(simulationId, stateId, action) {
  if (action.type === 'found') {
    // host mora biti validan kandidat — jos jednom (trka sa drugim AI).
    const sponsor = await loadSponsor(simulationId, stateId);
    const situation = await loadKinSituation(simulationId, sponsor);
    if (!assertHostCandidate(await listHostCandidates(simulationId, sponsor, situation.foreignCities), action.hostStateId)) {
      return { skipped: 'Host vise nije validan za vladu u egzilu.' };
    }
    await foundExileGovernment(simulationId, stateId, {
      name: action.name,
      amount: action.amount,
      hostStateId: action.hostStateId
    });
    return { done: action.reason };
  }
  if (action.type === 'fund') {
    await fundExileGovernment(simulationId, stateId, {
      movementStateId: action.movementStateId,
      amount: action.amount
    });
    return { done: action.reason };
  }
  if (action.type === 'uprising') {
    await launchSponsoredUprising(simulationId, stateId, {
      targetStateId: action.targetStateId,
      name: action.name
    }, { baseShare: action.baseShare });
    return { done: action.reason };
  }
  return { skipped: 'Nepoznata akcija.' };
}

async function applyFormStateGoalTurn(simulationId) {
  const stateIds = await listCandidateStateIds(simulationId);
  const updated = [];
  for (const stateId of stateIds) {
    const goals = await listActiveStateGoals(stateId);
    if (!goals.some((goal) => goal.kind === 'form_state' || goal.kind === 'protect_kin')) continue;
    let action;
    try {
      action = await planForState(simulationId, stateId);
    } catch (error) {
      console.error(`Plan form_state za drzavu ${stateId} nije uspio:`, error);
      continue;
    }
    if (!action) continue;
    try {
      const result = await executeAction(simulationId, stateId, action);
      if (result.done) updated.push({ stateId, ...action, note: result.done });
    } catch (error) {
      console.error(`form_state akcija (${action.type}) za drzavu ${stateId} nije uspjela:`, error.message);
    }
  }
  return { updated };
}

export { applyFormStateGoalTurn, planForState };
