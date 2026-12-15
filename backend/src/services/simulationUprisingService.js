import { UPRISING_MAX_RADIUS, UPRISING_NATIONAL_SHARE, UPRISING_RADIUS_STEPS } from '../../../shared/economy/index.js';
import { resolveUprisingThreshold } from '../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from '../repositories/simulationGovernmentBonusRepository.js';
import { createMapDomain } from '../models/simulationMapModel.js';
import { planUprisingTerritory, resolveUprisingBlocker, selectUprisingCities } from '../models/simulationUprisingModel.js';
import { listReservedBattleLocals } from '../repositories/simulationBattleMapPlacementRepository.js';
import { loadExileJurisdictions } from '../repositories/exile/exileJurisdictionRepository.js';
import { clearStateGuerrilla } from '../repositories/exile/guerrillaRepository.js';
import { loadCityCompositions } from '../repositories/simulationCityNationalityRepository.js';
import { listSimulationCities } from '../repositories/simulationCityRepository.js';
import { loadStateNationalityMap } from '../repositories/nationality/nationalityCatalogRepository.js';
import { syncSimulationCities } from '../repositories/simulationCitySeedRepository.js';
import { findSimulationMap } from '../repositories/simulationMapRepository.js';
import {
  applyUprisingTerritory,
  insertUprising,
  isStateInActiveWar,
  listStateUprisings,
  listUprisingStates
} from '../repositories/simulationUprisingRepository.js';
import { insertSimulationWar } from '../repositories/simulationWarRepository.js';
import { findSimulationTimeline } from '../repositories/simulationWarSharedRepository.js';
import { withTransaction } from '../repositories/simulationWarWriteHelpers.js';
import { conflictError, notFoundError, validationError } from './warErrors.js';
import { parsePositiveInteger } from './simulationEconomyValidation.js';

import { findPendingUprisingApproval, findUprisingPatron, isSponsoredExile, requestUprisingApproval } from './exile/uprisingApprovalService.js';

const RADIUS_RULE = { steps: UPRISING_RADIUS_STEPS, maxRadius: UPRISING_MAX_RADIUS };

// baseShare: 80% za sopstveni ustanak, 50% kada ga finansira sponzor (REQ-SW-649).
async function loadUprisingContext(simulationId, stateId, { baseShare = UPRISING_NATIONAL_SHARE } = {}) {
  const states = await listUprisingStates(simulationId);
  const state = states.find((entry) => entry.id === stateId) ?? null;
  if (!state) throw notFoundError('Drzava nije pronadjena u ovoj simulaciji.', 'state_not_found');
  const map = await findSimulationMap(simulationId);
  const { exileStateIds, jurisdictionOf } = await loadExileJurisdictions(simulationId, map);
  const isExile = exileStateIds.has(stateId);
  // Vlada u egzilu dize ustanak samo u drzavi jurisdikcije (REQ-SW-697).
  const jurisdictionId = isExile ? (jurisdictionOf.get(stateId) ?? null) : null;
  const blocker = map
    ? resolveUprisingBlocker({ state, isExile, inActiveWar: await isStateInActiveWar(simulationId, stateId) })
    : 'Simulacija nema mapu.';
  const cities = await listSimulationCities(simulationId);
  const compositions = await loadCityCompositions(simulationId);
  const governmentBonuses = await loadSimulationGovernmentBonuses(simulationId);
  const titular = await loadStateNationalityMap(simulationId);
  const nationalityId = titular.get(stateId) ?? null;
  // Ustanak ne cilja drzavu iste titularne nacije: to je njena drzava, kao ni ranije sopstvena (REQ-SW-641).
  const targets = states
    .filter((target) => target.id !== stateId && !target.isConfederation && !target.isUnEntity && !exileStateIds.has(target.id)
      && nationalityId !== null && titular.get(target.id) !== nationalityId && (!isExile || target.id === jurisdictionId))
    .map((target) => {
      // Red i mir u vladi ciljne drzave podize prag ustanka (REQ-SW-308).
      const threshold = resolveUprisingThreshold(bonusesOf(governmentBonuses, target.id), baseShare);
      return {
        stateId: target.id,
        name: target.name,
        color: target.color,
        thresholdPercent: threshold * 100,
        cities: selectUprisingCities(cities, compositions, { targetStateId: target.id, nationalityId, threshold })
      };
    })
    .filter((target) => target.cities.length > 0);
  const jurisdiction = jurisdictionId === null ? null : { stateId: jurisdictionId, name: states.find((entry) => entry.id === jurisdictionId)?.name ?? '' };
  const sponsoredExile = isExile && await isSponsoredExile(simulationId, stateId);
  return { state, nationalityId, map, isExile, isSponsoredExile: sponsoredExile, blocker, cities, targets, jurisdiction };
}

function presentTargets(targets) {
  return targets.map((target) => ({ ...target, cities: target.cities.map(({ cell, ...city }) => city) }));
}

async function getUprisingOptionsRecord(simulationIdValue, stateIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const context = await loadUprisingContext(simulationId, stateId);
  const noTargets = context.isExile && !context.jurisdiction
    ? 'Vlada u egzilu nema jurisdikciju: nijedna drzava nema stanovnike ove nacionalnosti.'
    : `Drzava jurisdikcije nema grad sa vise od ${UPRISING_NATIONAL_SHARE * 100}% stanovnika ove nacionalnosti.`;
  const targetStateId = context.jurisdiction?.stateId;
  const patron = context.isSponsoredExile ? await findUprisingPatron(simulationId, stateId, context.map, targetStateId) : null;
  const approval = patron ? await findPendingUprisingApproval(simulationId, stateId, patron.stateId, targetStateId) : null;
  const reason = context.blocker ?? (context.targets.length === 0 ? noTargets : null)
    ?? (context.isSponsoredExile && !patron ? 'Vlada u egzilu nema matičnu državu koja može odobriti ustanak.' : null)
    ?? (approval ? `Čeka se odobrenje države ${patron.name}.` : null);
  return {
    isExile: context.isExile,
    jurisdiction: context.jurisdiction,
    canLaunch: reason === null,
    patron,
    approvalPending: Boolean(approval),
    reason,
    nationalSharePercent: UPRISING_NATIONAL_SHARE * 100,
    radiusRule: RADIUS_RULE,
    targets: presentTargets(context.targets),
    history: await listStateUprisings(simulationId, stateId)
  };
}

function requireUprisingTarget(context, targetStateId, baseShare = UPRISING_NATIONAL_SHARE) {
  if (context.blocker) throw conflictError(context.blocker, 'uprising_not_allowed');
  const target = context.targets.find((entry) => entry.stateId === targetStateId);
  if (!target) {
    throw validationError(
      `Ustanak je moguc samo u drzavi jurisdikcije, u gradovima sa vise od ${baseShare * 100}% stanovnika ove nacionalnosti.`,
      'uprising_target_invalid'
    );
  }

  return target;
}

async function executeUprising(simulationId, stateId, targetStateId, { baseShare = UPRISING_NATIONAL_SHARE, approvedByStateId = null } = {}) {
  const context = await loadUprisingContext(simulationId, stateId, { baseShare });
  const target = requireUprisingTarget(context, targetStateId, baseShare);
  if (context.isSponsoredExile) {
    const patron = await findUprisingPatron(simulationId, stateId, context.map, targetStateId);
    if (!patron || patron.stateId !== approvedByStateId) {
      throw conflictError('Za ustanak je potrebna saglasnost trenutne matične države.', 'uprising_approval_required');
    }
  }
  const domain = createMapDomain(context.map);
  const plan = planUprisingTerritory({
    domain,
    holders: context.map.holders,
    allCities: context.cities,
    uprisingCities: target.cities,
    targetStateId,
    reserved: await listReservedBattleLocals(simulationId, domain)
  });
  if (plan.cityIds.length === 0) throw conflictError('Svi gradovi ustanka su u podrucju aktivne bitke.', 'uprising_cities_reserved');

  await applyUprisingTerritory(context.map, plan.locals, { stateId, targetStateId });
  const warId = await insertSimulationWar(simulationId, {
    name: `Ustanak ${context.state.name} u ${target.name}`.slice(0, 120),
    sideAName: context.state.name.slice(0, 80),
    sideBName: target.name.slice(0, 80),
    sideAParticipantIds: [stateId],
    sideBParticipantIds: [targetStateId],
    joinDefendingConfederations: false
  });
  const simulation = await findSimulationTimeline(simulationId);
  await insertUprising(simulationId, {
    stateId, targetStateId, nationalityId: context.nationalityId, warId, turnNumber: simulation.turnNumber,
    cityIds: plan.cityIds, cellCount: plan.locals.length
  });
  await syncSimulationCities(simulationId);
  // Gerila prestaje sa ustankom: jedinice postaju regularne (REQ-SW-698).
  await clearStateGuerrilla(simulationId, stateId);
  return { warId, cityIds: plan.cityIds, cellCount: plan.locals.length };
}

async function launchUprisingRecord(simulationIdValue, stateIdValue, payload = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const stateId = parsePositiveInteger(stateIdValue, 'ID drzave');
  const targetStateId = parsePositiveInteger(payload?.targetStateId, 'Ciljna drzava');
  return withTransaction(async () => {
    const context = await loadUprisingContext(simulationId, stateId);
    const target = requireUprisingTarget(context, targetStateId);
    if (!context.isSponsoredExile) return executeUprising(simulationId, stateId, targetStateId);
    const { turnNumber } = await findSimulationTimeline(simulationId);
    return requestUprisingApproval(simulationId, context, target, turnNumber);
  });
}

export { executeUprising, getUprisingOptionsRecord, launchUprisingRecord, loadUprisingContext };
