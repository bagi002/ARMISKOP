// Podaci o kandidatima za sporazum ministra spoljnih poslova (REQ-SW-435, REQ-SW-565).
const COOLDOWN_TURNS = 8;

function enemyOfAlly(world, otherId) {
  return [...world.allies].some((allyId) => Number(world.relationOf(allyId, otherId) ?? 0) <= -60);
}

// Vrste koje se ne predlazu: postoji sporazum, ponuda ceka ili je nasa ponuda odbijena u zadnjih COOLDOWN_TURNS poteza.
function blockedKindsFor(world, otherId, pending, history, turnNumber) {
  const blocked = new Set();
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

export { COOLDOWN_TURNS, blockedKindsFor, enemyOfAlly, sharedEnemyCount };
