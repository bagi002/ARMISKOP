import {
  REVANCHE, TERRITORIAL_DISPUTE, computeWarTension, findRevancheOpportunity, resolveSuperiority, sameConfederationBloc
} from '../../../../shared/government/index.js';
import { holdsClaimedCity } from '../../../../shared/military/claimGoalPlanner.js';
import { loadTensionContext } from './warTensionContext.js';
import { loadMilitaryFunds } from './warTensionFunds.js';

// Ratna napetost prema svakoj mogucoj meti (REQ-SW-418, REQ-SW-1122); world iz loadPremierWorld.
const POOR_FUNDS_TURNS = 4;
const MINORITY_SHARE = 0.5;
const BORDER_RADIUS_KM = 100;

function warPartnersOf(wars, stateId) {
  const result = new Set();
  wars.filter((war) => war.sides.A.includes(stateId) || war.sides.B.includes(stateId))
    .forEach((war) => [...war.sides.A, ...war.sides.B].forEach((id) => result.add(id)));
  return result;
}

function listTargets(world, context) {
  const atWar = warPartnersOf(context.wars, world.stateId);
  const candidates = new Set(world.neighborsOf(world.stateId));
  world.allies.forEach((ally) => world.neighborsOf(ally).forEach((id) => candidates.add(id)));
  return [...candidates].filter((id) => context.regular.has(id)
    && !world.ownStates.has(id)
    && !world.allies.has(id)
    && !world.enemies.has(id)
    && !atWar.has(id)
    // Clanice iste KF (i KF↔clanica) nisu mete dok traje clanstvo; separatizam ide nezavisnoscu (REQ-SW-1122).
    // Izuzetak je protivnik iz zavrsenog ustanka (revansizam, REQ-SW-804): KF tada ne ulazi u rat (REQ-SW-735).
    && (context.revancheStateIds.has(id) || !sameConfederationBloc(context.confederationOf, world.stateId, id)));
}

function hasMinority(world, context, targetId) {
  const nationalityId = context.titular.get(world.stateId);
  // Nasi u drzavi iste titularne nacije nisu manjina, pa ni povod (REQ-SW-641).
  if (nationalityId === undefined || context.titular.get(targetId) === nationalityId) return false;
  return world.cities.some((city) => {
    if (city.holderStateId !== targetId) return false;
    const composition = context.compositions.get(city.id);
    const total = composition ? [...composition.values()].reduce((sum, value) => sum + value, 0) : 0;
    return total > 0 && (composition.get(nationalityId) ?? 0) / total >= MINORITY_SHARE;
  });
}

function collectCasusBelli(world, context, targetId) {
  const reasons = [];
  if (hasMinority(world, context, targetId)) reasons.push('naša nacionalnost u njihovom gradu');
  const holdsOurs = world.cities.some((city) => city.officialStateId === world.stateId && city.holderStateId === targetId);
  if (holdsOurs || context.peaceReceivers.has(targetId)) reasons.push('naša teritorija');
  if (holdsClaimedCity(world, context.claimCityIds, targetId)) reasons.push('teritorijalna pretenzija');
  // Prvi cilj drzave je dodatni povod uz pretenziju (REQ-SW-770).
  if (holdsClaimedCity(world, context.reclaimCityIds, targetId)) reasons.push('teritorija izgubljena u ustanku');
  if (context.wars.some((war) => [...world.allies].some((ally) => (war.sides.A.includes(ally) && war.sides.B.includes(targetId)) || (war.sides.B.includes(ally) && war.sides.A.includes(targetId))))) {
    reasons.push('napali su saveznika');
  }
  if (context.revancheStateIds.has(targetId)) reasons.push(REVANCHE.casusBelli);
  if (context.disputeStateIds?.has(targetId)) reasons.push(TERRITORIAL_DISPUTE.casusBelli);
  if (context.casusBelli.some((entry) => entry.againstStateId === targetId)) reasons.push('odbijen ultimatum');
  if (context.broken.some((event) => event.stateAId === targetId && event.stateBId === world.stateId)) reasons.push('prekršen sporazum');
  return reasons;
}

function hasPact(world, context, targetId) {
  const pair = (left, right) => (left === world.stateId && right === targetId) || (left === targetId && right === world.stateId);
  return world.treaties.some((treaty) => treaty.kind === 'non_aggression' && pair(treaty.stateAId, treaty.stateBId))
    || context.nonAggression.some((row) => pair(Number(row.first_state_id), Number(row.second_state_id)));
}

// Revansizam (REQ-SW-804) i sporni gradovi (REQ-SW-929): prilika kada je meta u drugom ratu ili nije bitno jaca; dok traje pakt prilike nema.
function revancheOpportunity(world, context, targetId, superiority, pact) {
  if (!context.revancheStateIds.has(targetId) && !context.disputeStateIds?.has(targetId)) return null;
  const targetWars = context.wars.filter((war) => [...war.sides.A, ...war.sides.B].includes(targetId)
    && ![...war.sides.A, ...war.sides.B].includes(world.stateId));
  return findRevancheOpportunity({ targetWars, superiority, pact });
}

function countActiveWars(world, context) {
  return context.wars.filter((war) => war.sides.A.includes(world.stateId) || war.sides.B.includes(world.stateId)).length;
}

// Napetost za zadate mete; bez zajednicke granice nema fronta, pa se mapa ne pretrazuje (REQ-SW-932).
function tensionsForTargets(world, context, profile, targetIds) {
  const neighbors = world.neighborsOf(world.stateId);
  const remoteWorld = { ...world, grid: null };
  const poorFunds = context.funds.balance < POOR_FUNDS_TURNS * context.funds.mandatory;
  const activeWars = countActiveWars(world, context);
  return targetIds.map((targetId) => {
    const superiority = resolveSuperiority(neighbors.has(targetId) ? world : remoteWorld, context, targetId, BORDER_RADIUS_KM);
    const pact = hasPact(world, context, targetId);
    const diplomaticPenalty = Math.max(
      context.aggressionPenalty(targetId),
      context.aggressionPenalty(context.confederationOf.get(targetId))
    );
    return {
      targetId,
      superiority: superiority.value,
      targetName: world.stateNames.get(targetId) ?? `Država ${targetId}`,
      tension: computeWarTension({
        relation: world.relationOf(world.stateId, targetId),
        casusBelli: collectCasusBelli(world, context, targetId),
        superiority: superiority.value,
        targetAllies: superiority.allies,
        diplomaticPenalty,
        militaristic: profile === 'militaristic',
        pact,
        opportunity: revancheOpportunity(world, context, targetId, superiority.value, pact),
        unRestricted: world.unMeasureCount > 0,
        poorFunds,
        activeWars
      })
    };
  });
}

// [{ targetId, targetName, superiority, tension: { value, parts } }] za sve moguce mete.
async function computeTargetTensions(world, turnNumber, profile) {
  const context = await loadTensionContext(world, turnNumber);
  return tensionsForTargets(world, context, profile, listTargets(world, context))
    .sort((left, right) => right.tension.value - left.tension.value);
}

export { computeTargetTensions, loadMilitaryFunds, tensionsForTargets };
