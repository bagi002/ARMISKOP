import { all } from '../../config/database.js';
import { createNeighborLookup } from '../../../../shared/diplomacy/index.js';
import { collectOwnerNeighbors } from '../../../../shared/map/index.js';
import { createMapDomain } from '../../models/simulationMapModel.js';
import { loadConfederationOfMembers } from '../confederationMembershipRepository.js';
import { findSimulationMap } from '../simulationMapRepository.js';
import { listDiplomacyStates } from './diplomacyAccessRepository.js';
import { ensureDiplomacySeeded } from './diplomacySeedRepository.js';
import { findTurnNumber, listRelationEvents, listRelationRows } from './relationRepository.js';
import { PRIVATE_RELATION_KINDS } from './privateRelationKinds.js';
import { listPairEvents } from './pairEventsRepository.js';
import { loadReputationMap, reputationOf } from './reputationRepository.js';
import { listActiveTreaties, listStateTreaties } from './treatyRepository.js';
import { listPendingOffers, listStateOffers } from './treatyOfferRepository.js';

// Citanje diplomatije za stranicu Diplomatija i karticu Odnosi (REQ-SW-370, REQ-SW-371).
const TOP_RELATIONS = 5;
const CASUS_BELLI_TURNS = 12;

async function loadStatesWithReputation(simulationId) {
  const states = await listDiplomacyStates(simulationId);
  const reputations = await loadReputationMap(simulationId);
  return states.map((state) => ({ ...state, reputation: reputationOf(reputations, state.id) }));
}

function keepKnown(items, stateIds, keys) {
  return items.filter((item) => keys.every((key) => item[key] === null || stateIds.has(item[key])));
}

async function listCasusBelli(simulationId, turn, stateId = null) {
  const events = await listRelationEvents(simulationId, {
    stateId, kinds: ['ultimatum_rejected'], fromTurn: Math.max(0, turn - CASUS_BELLI_TURNS), limit: 100
  });
  return events
    .map((event) => ({ holderStateId: event.stateBId, againstStateId: event.stateAId, turnNumber: event.turnNumber, reason: event.note }));
}

async function loadPublicDiplomacy(simulationId) {
  await ensureDiplomacySeeded(simulationId);
  const turnNumber = await findTurnNumber(simulationId);
  const states = await loadStatesWithReputation(simulationId);
  const stateIds = new Set(states.map((state) => state.id));
  return {
    turnNumber,
    states,
    relations: keepKnown(await listRelationRows(simulationId), stateIds, ['stateAId', 'stateBId']),
    treaties: keepKnown(await listActiveTreaties(simulationId), stateIds, ['stateAId', 'stateBId'])
  };
}

async function loadDiplomacyOverview(simulationId) {
  const publicRecord = await loadPublicDiplomacy(simulationId);
  const stateIds = new Set(publicRecord.states.map((state) => state.id));
  return {
    ...publicRecord,
    offers: keepKnown(await listPendingOffers(simulationId), stateIds, ['fromStateId', 'toStateId']),
    events: keepKnown(await listRelationEvents(simulationId, { limit: 40, excludeKinds: PRIVATE_RELATION_KINDS }), stateIds, ['stateAId', 'stateBId']),
    casusBelli: await listCasusBelli(simulationId, publicRecord.turnNumber)
  };
}

// Opcije forme ultimatuma: gradovi (bez glavnih) i savezi drugih drzava, i susjedi ove drzave. Susjed je konfederacija, a ne
// njena članica, i od nje se mogu tražiti gradovi članica (REQ-SW-1520).
async function loadUltimatumOptions(simulationId, stateId, treaties) {
  const cities = await all(
    'SELECT id, name, state_id FROM simulation_cities WHERE simulation_id = ? AND is_capital = 0 AND state_id != ? ORDER BY name COLLATE NOCASE;',
    [simulationId, stateId]
  );
  const map = await findSimulationMap(simulationId);
  const confederationOf = await loadConfederationOfMembers(simulationId);
  const neighborsOf = map ? collectOwnerNeighbors(createMapDomain(map), map.holders) : new Map();
  const neighbors = createNeighborLookup(neighborsOf, confederationOf)(stateId);
  return {
    cities: cities.map((city) => ({
      id: Number(city.id), name: city.name, stateId: Number(city.state_id), confederationId: confederationOf.get(Number(city.state_id)) ?? null
    })),
    alliances: treaties.filter((treaty) => treaty.kind === 'alliance').map((treaty) => [treaty.stateAId, treaty.stateBId]),
    neighborStateIds: [...neighbors]
  };
}

// hidePrivate: gledalac nije ucesnik, pa tajni dogadjaji (REQ-SW-892) ostaju skriveni.
async function loadStateRelations(simulationId, stateId, { hidePrivate = false } = {}) {
  await ensureDiplomacySeeded(simulationId);
  const turnNumber = await findTurnNumber(simulationId);
  const states = await loadStatesWithReputation(simulationId);
  const state = states.find((candidate) => candidate.id === stateId);
  if (!state) return null;
  const values = new Map();
  (await listRelationRows(simulationId)).forEach((row) => {
    if (row.stateAId === stateId) values.set(row.stateBId, row.value);
    if (row.stateBId === stateId) values.set(row.stateAId, row.value);
  });
  const ranked = states
    .filter((other) => other.id !== stateId)
    .map((other) => ({ stateId: other.id, name: other.name, color: other.color, value: values.get(other.id) ?? 0 }))
    .sort((left, right) => right.value - left.value || left.name.localeCompare(right.name));
  const activeTreaties = await listActiveTreaties(simulationId);
  return {
    turnNumber,
    state,
    states,
    best: ranked.slice(0, TOP_RELATIONS),
    worst: ranked.slice(-TOP_RELATIONS).reverse(),
    relations: ranked,
    // Sve sto vazi ili ceka je potpuno; limit vazi samo za istoriju (REQ-SW-680).
    treaties: [
      ...activeTreaties.filter((treaty) => treaty.stateAId === stateId || treaty.stateBId === stateId).reverse(),
      ...(await listStateTreaties(simulationId, stateId)).filter((treaty) => treaty.status !== 'active')
    ],
    offers: [
      ...(await listPendingOffers(simulationId)).filter((offer) => offer.fromStateId === stateId || offer.toStateId === stateId).reverse(),
      ...(await listStateOffers(simulationId, stateId)).filter((offer) => offer.status !== 'pending')
    ],
    pairEvents: (await listPairEvents(simulationId, stateId)).filter((event) => !hidePrivate || !PRIVATE_RELATION_KINDS.includes(event.kind)),
    events: await listRelationEvents(simulationId, { stateId, limit: 40, excludeKinds: hidePrivate ? PRIVATE_RELATION_KINDS : null }),
    casusBelli: await listCasusBelli(simulationId, turnNumber, stateId),
    ultimatumOptions: await loadUltimatumOptions(simulationId, stateId, activeTreaties)
  };
}

export { listCasusBelli, loadDiplomacyOverview, loadPublicDiplomacy, loadStateRelations };
