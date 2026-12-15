import { FORM_STATE_HOST_DESIRE, planFormStateKinAction, uprisingShareForGoal } from '../../../../shared/government/formStateKinPolicy.js';
import { SPONSORED_UPRISING_SHARE } from '../../../../shared/economy/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { findConfederationOfState } from '../../repositories/confederationMembershipRepository.js';
import { all } from '../../config/database.js';
import { listActiveStateGoals } from '../../repositories/government/nationalGoalRepository.js';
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
  let uprisingTargets = [];
  if (situation.activeMovement) {
    try {
      const goal = goals.find((entry) => entry.kind === 'form_state'
        && String(entry.params?.formedStateName ?? '').toLocaleLowerCase('sr')
          === String(situation.activeMovement.name).toLocaleLowerCase('sr'));
      const baseShare = goal ? uprisingShareForGoal(goal) : SPONSORED_UPRISING_SHARE;
      uprisingTargets = (await loadUprisingContext(simulationId, situation.activeMovement.id, { baseShare })).targets;
    } catch {
      uprisingTargets = [];
    }
  }
  return planFormStateKinAction({
    goals,
    stateNameKeys: await loadStateNameKeys(simulationId),
    // AI drzava i dalje vodi jednu vladu u egzilu; vise vlada (po jurisdikciji) bira samo igrac (Issue #272).
    foundBlocker: situation.foundBlocker
      ?? (situation.activeMovement ? `Vec finansiras vladu u egzilu ${situation.activeMovement.name}.` : null),
    activeMovement: situation.activeMovement
      ? {
        id: situation.activeMovement.id,
        name: situation.activeMovement.name,
        hostStateId: situation.activeMovement.hostStateId
      }
      : null,
    foreignBalance,
    foreignMandatory,
    uprisingTargets,
    hostCandidates: hosts,
    readyHostIds: await loadReadyHostIds(simulationId, stateId, [
      ...goals.filter((goal) => goal.kind === 'form_state').map((goal) => Number(goal.params?.hostStateId)),
      Number(situation.activeMovement?.hostStateId)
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
