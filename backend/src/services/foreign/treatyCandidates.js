import { TREATY_KINDS, resolvePowerOf } from '../../../../shared/diplomacy/index.js';
import { resolveSharedThreat } from '../../../../shared/government/offers/index.js';

// Podaci o kandidatima za sporazum ministra spoljnih poslova (REQ-SW-435, REQ-SW-565).
const COOLDOWN_TURNS = 8;

function enemyOfAlly(world, otherId) {
  return [...world.allies].some((allyId) => Number(world.relationOf(allyId, otherId) ?? 0) <= -60);
}

// Vrste koje se ne predlazu: postoji sporazum, ponuda ceka, nasa ponuda je odbijena u zadnjih COOLDOWN_TURNS poteza
// ili je vrsta zabranjena (vlada van scene / autonomija clanice KF, REQ-SW-911; restricted(kind) -> razlog | null).
function blockedKindsFor(world, otherId, pending, history, turnNumber, restricted = () => null) {
  const blocked = new Set(Object.keys(TREATY_KINDS).filter((kind) => restricted(kind)));
  world.treaties.filter((treaty) => [treaty.stateAId, treaty.stateBId].includes(world.stateId) && [treaty.stateAId, treaty.stateBId].includes(otherId))
    .forEach((treaty) => blocked.add(treaty.kind));
  pending.filter((offer) => [offer.fromStateId, offer.toStateId].includes(otherId) && [offer.fromStateId, offer.toStateId].includes(world.stateId))
    .forEach((offer) => blocked.add(offer.kind));
  history.filter((offer) => offer.fromStateId === world.stateId && offer.toStateId === otherId && offer.status === 'rejected' && offer.resolvedTurn >= turnNumber - COOLDOWN_TURNS)
    .forEach((offer) => blocked.add(offer.kind));
  return blocked;
}

function sharedEnemyCount(world, otherId) {
  let count = 0;
  for (const enemyId of world.enemies) {
    if (Number(world.relationOf(otherId, enemyId) ?? 0) <= -40) count += 1;
  }
  return count;
}

// Opasnost koju dijelimo sa drugom državom (REQ-SW-1530): sile koje graniče sa nama, a neprijateljske su objema.
function sharedThreat(world, otherId) {
  const powerOf = resolvePowerOf(world.confederationOf ?? new Map());
  const ours = powerOf(world.stateId);
  const theirs = powerOf(otherId);
  const points = (id) => world.armyPoints?.get(id) ?? 0;
  const ids = new Set([...(world.neighborsOf?.(world.stateId) ?? []), ...world.enemies].map(powerOf));
  const powers = [...ids].filter((id) => id !== ours && id !== theirs).map((id) => ({
    strength: points(id), relationToUs: world.relationOf(ours, id) ?? 0, relationToThem: world.relationOf(theirs, id) ?? 0, atWar: world.enemies.has(id)
  }));
  return resolveSharedThreat(powers, points(ours), points(theirs));
}

export { COOLDOWN_TURNS, blockedKindsFor, enemyOfAlly, sharedEnemyCount, sharedThreat };
