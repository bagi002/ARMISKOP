import { resolveKinWarTargetBlocker } from '../../../../shared/government/index.js';
import { loadStateStrategy } from '../../repositories/premier/strategyRepository.js';
import { listExileStateIds } from '../../repositories/simulationCityEconomyContextRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { loadPremierWorld } from '../premier/premierWorldService.js';
import { loadTensionContext } from '../premier/warTensionContext.js';
import { tensionsForTargets } from '../premier/warTensionService.js';

// Mete objave rata po zahtjevu maticne drzave (REQ-SW-932, Issue #418): sve drzave osim nemogucih, sa
// napetoscu i odnosom snaga iz iste procjene koju koristi premijer.
const EXILE_BLOCKER = 'Vlada u egzilu nema teritoriju; traži od nje ustanak.';

function pactPartners(obligations, stateId) {
  const partners = new Set();
  obligations.forEach((row) => {
    const pair = [Number(row.first_state_id), Number(row.second_state_id)];
    if (pair.includes(stateId)) partners.add(pair[0] === stateId ? pair[1] : pair[0]);
  });
  return partners;
}

function blockerInput(world, state, premierWorld, context, landlessIds) {
  const movementId = state.movement.id;
  return {
    movementId,
    sponsorId: world.sponsor.id,
    confederationOf: context.confederationOf,
    membersOf: context.membersOf,
    enemies: state.enemyIds,
    allies: premierWorld.allies,
    pactIds: pactPartners(context.nonAggression, movementId),
    landlessIds,
    foreignWarEnemyIds: state.foreignWarEnemyIds,
    joinableEnemyIds: new Set(state.wars.flatMap((war) => war.enemies))
  };
}

// { blocker, targets: Map id -> podaci za odluku, blockers: Map id -> razlog }.
async function loadKinWarState(world, state) {
  const empty = { targets: new Map(), blockers: new Map() };
  if (state.movement.isExile) return { blocker: EXILE_BLOCKER, ...empty };
  const movementId = state.movement.id;
  const premierWorld = await loadPremierWorld(world.simulationId, movementId);
  if (!premierWorld?.hasMap) return { blocker: 'Simulacija nema mapu.', ...empty };
  const context = await loadTensionContext(premierWorld, world.turnNumber);
  const landlessIds = await listExileStateIds(world.simulationId, await findSimulationMap(world.simulationId));
  const input = blockerInput(world, state, premierWorld, context, landlessIds);
  const blockers = new Map();
  const allowed = [];
  world.states.forEach((entry) => {
    const blocker = resolveKinWarTargetBlocker({ ...input, targetId: entry.id });
    if (blocker) blockers.set(entry.id, blocker);
    else allowed.push(entry.id);
  });
  const { profile } = (await loadStateStrategy(movementId)) ?? {};
  const neighbors = premierWorld.neighborsOf(movementId);
  const sponsorEnemies = new Set(world.sponsorWars.flatMap((war) => war.enemies));
  const targets = new Map(tensionsForTargets(premierWorld, context, profile, allowed).map((entry) => [entry.targetId, {
    tensionParts: entry.tension.parts,
    superiority: entry.superiority,
    targetRelation: world.relationOf(movementId, entry.targetId),
    hasBorder: neighbors.has(entry.targetId) || premierWorld.bordersWith(entry.targetId),
    ownPoints: world.pointsOf(movementId),
    sponsorAtWar: sponsorEnemies.has(entry.targetId)
  }]));
  return { blocker: targets.size ? null : 'Nema države kojoj može objaviti rat.', targets, blockers };
}

// Opcije za panel: mete sa procjenom i razlogom, odvojene po tome da li maticna drzava ratuje sa metom.
function presentKinWarTargets(world, warState, presentOutlook) {
  return {
    blocker: warState.blocker,
    targets: world.states.filter((entry) => warState.targets.has(entry.id)).map((entry) => ({
      stateId: entry.id,
      name: entry.name,
      sponsorAtWar: warState.targets.get(entry.id).sponsorAtWar,
      outlook: presentOutlook(entry.id)
    }))
  };
}

export { loadKinWarState, presentKinWarTargets };
