import { decidePassageOffer, resolvePassageInterest, resolvePassageNeed } from '../../../../shared/government/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { loadMovementRelations } from '../../repositories/movement/movementRelationsRepository.js';
import { loadStateNationalityMap } from '../../repositories/nationality/nationalityCatalogRepository.js';
import { loadWarPlan } from '../../repositories/premier/warPlanRepository.js';

// Podaci za pravo prolaza (REQ-SW-773): kome je prolaz potreban i da li davalac ima interes.
async function loadPassageContext(world) {
  const { simulationId } = world;
  const { relations } = await cachedInPhase(`passageRelations:${simulationId}`, () => loadMovementRelations(simulationId));
  const nations = await cachedInPhase(`stateNationalities:${simulationId}`, () => loadStateNationalityMap(simulationId));
  const listOf = (map, stateId) => (map?.[String(stateId)] ?? []).map(Number);

  const alliesOf = (stateId) => new Set(world.treaties.filter((treaty) => treaty.kind === 'alliance' && [treaty.stateAId, treaty.stateBId].includes(stateId))
    .map((treaty) => (treaty.stateAId === stateId ? treaty.stateBId : treaty.stateAId)));
  const sameNation = (left, right) => nations.has(left) && nations.get(left) === nations.get(right);

  async function needOf(requesterId, ownerId) {
    return resolvePassageNeed({
      ownStates: new Set([requesterId, ...listOf(relations.ownStates, requesterId)]),
      enemies: new Set(listOf(relations.enemies, requesterId)),
      allies: alliesOf(requesterId),
      warTargetId: (await loadWarPlan(requesterId))?.targetId ?? null,
      exileHostId: listOf(relations.guerrillaHosts, requesterId)[0] ?? null
    }, { stateId: ownerId, neighbors: world.neighborsOf(ownerId), sameNation: sameNation(requesterId, ownerId) });
  }

  // Ponuda upucena nama; to_receiver znaci da posiljalac nama daje prolaz.
  async function decideOffer(offer, params) {
    const us = world.stateId;
    const from = offer.fromStateId;
    const relation = world.relationOf(us, from);
    const isEnemy = world.enemies.has(from);
    if (offer.terms?.direction === 'to_receiver') {
      const need = await needOf(us, from);
      return decidePassageOffer(relation, params.passageRelation, { need, interest: need?.reason, isEnemy });
    }
    const need = await needOf(from, us);
    const ourAllies = alliesOf(us);
    const owner = { stateId: us, enemies: world.enemies, sameNation: sameNation(us, from) };
    return decidePassageOffer(relation, params.passageRelation, {
      need, isEnemy,
      targetsAlly: Boolean(need?.targets.some((id) => ourAllies.has(id))),
      interest: need ? resolvePassageInterest({ owner, targets: need.targets, relationOf: world.relationOf }) : null
    });
  }

  return { decideOffer, needOf };
}

export { loadPassageContext };
