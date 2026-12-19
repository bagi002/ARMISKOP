import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadConfederationMembers } from '../../repositories/confederationMembershipRepository.js';
import { listCasusBelli } from '../../repositories/diplomacy/diplomacyReadRepository.js';
import { listRelationEvents } from '../../repositories/diplomacy/relationRepository.js';
import {
  listActiveWarSides, listMapUnits, listPeaceTerritoryReceivers, listRegularStateIds, loadLatestArmyPoints
} from '../../repositories/premier/premierWarRepository.js';
import { loadCityCompositions } from '../../repositories/simulationCityNationalityRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { listActiveObligations } from '../../repositories/simulationPeaceObligationRepository.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { loadMilitaryFunds } from './warTensionFunds.js';

// Kontekst ratne napetosti (REQ-SW-418, REQ-SW-1122); kesira se po fazi gdje je moguce (REQ-SW-476).
const CASUS_BELLI_TURNS = 12;

async function loadConfederationMaps(simulationId) {
  const membersOf = await cachedInPhase(`confederationMembers:${simulationId}`, () => loadConfederationMembers(simulationId));
  const confederationOf = new Map();
  membersOf.forEach((members, confederationId) => {
    members.forEach((memberId) => confederationOf.set(Number(memberId), Number(confederationId)));
  });
  return { membersOf, confederationOf };
}

async function loadTensionContext(world, turnNumber) {
  const simulationId = world.simulationId;
  const fromTurn = Math.max(0, turnNumber - CASUS_BELLI_TURNS);
  const wars = await listActiveWarSides(simulationId);
  const confederations = await loadConfederationMaps(simulationId);
  const {
    captureCityIds: claimCityIds, reclaimCityIds, revancheStateIds, disputeStateIds, aggressionPenalty
  } = await loadStateGoalBias(simulationId, world.stateId);
  return {
    turnNumber, wars,
    regular: await listRegularStateIds(simulationId),
    casusBelli: (await listCasusBelli(simulationId, turnNumber, world.stateId)).filter((entry) => entry.holderStateId === world.stateId),
    broken: await listRelationEvents(simulationId, { kinds: ['treaty_broken'], fromTurn, stateId: world.stateId, limit: 100 }),
    compositions: await cachedInPhase(`compositions:${simulationId}`, () => loadCityCompositions(simulationId)),
    titular: await cachedInPhase(`titular:${simulationId}`, () => loadStateNationalityMap(simulationId)),
    peaceReceivers: await listPeaceTerritoryReceivers(simulationId, world.stateId),
    units: await cachedInPhase(`mapUnits:${simulationId}`, () => listMapUnits(simulationId)),
    armyPoints: await cachedInPhase(`armyPoints:${simulationId}`, () => loadLatestArmyPoints(simulationId)),
    nonAggression: await listActiveObligations(simulationId, 'non_aggression'),
    funds: await loadMilitaryFunds(world),
    claimCityIds, reclaimCityIds, aggressionPenalty, revancheStateIds: revancheStateIds ?? new Set(),
    disputeStateIds: disputeStateIds ?? new Set(),
    ...confederations
  };
}

export { loadTensionContext };
