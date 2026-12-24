// Pravo prolaza (REQ-SW-773, Issue #146): ciste funkcije. Prolaz trazi samo drzava kojoj je vojno potreban,
// a daje ga samo drzava u dobrim odnosima koja od toga ima interes.
const PASSAGE_HOSTILE_RELATION = -40;

function bordersAny(neighbors, stateIds) {
  return [...stateIds].some((id) => neighbors.has(id));
}

// requester: { ownStates: Set, enemies: Set, allies: Set, warTargetId, exileHostId }; owner: { stateId, neighbors: Set, sameNation }.
// Vraca { reason, targets } (targets: drzave protiv kojih prolaz sluzi) ili null.
function resolvePassageNeed(requester, owner) {
  if (requester.enemies.has(owner.stateId) || requester.ownStates.has(owner.stateId)) return null;
  // Savez vec daje prolaz (REQ-SW-366).
  if (requester.allies.has(owner.stateId)) return null;
  if (requester.exileHostId) {
    const host = requester.exileHostId;
    if (owner.stateId === host || !(owner.sameNation || owner.neighbors.has(host))) return null;
    return { reason: 'egzil: baza za jedinice', targets: [host] };
  }
  if (!bordersAny(owner.neighbors, requester.ownStates)) return null;
  const enemies = [...requester.enemies].filter((id) => owner.neighbors.has(id));
  if (enemies.length) return { reason: 'rat: put do neprijatelja', targets: enemies };
  const target = requester.warTargetId;
  if (target && target !== owner.stateId && owner.neighbors.has(target)) return { reason: 'priprema rata: put do mete', targets: [target] };
  return null;
}

// Interes drzave koja daje prolaz. owner: { stateId, enemies: Set, sameNation }.
function resolvePassageInterest({ owner, targets, relationOf }) {
  if (targets.some((id) => owner.enemies.has(id))) return 'zajednički neprijatelj';
  if (targets.some((id) => relationOf(owner.stateId, id) <= PASSAGE_HOSTILE_RELATION)) return 'los odnos sa istim protivnikom';
  return owner.sameNation ? 'ista nacija' : null;
}

// Marza prihvatanja (acceptMargin) ne vazi za prolaz: trazi se pun prag dobrih odnosa.
function decidePassageOffer(relation, threshold, { need = null, interest = null, isEnemy = false, targetsAlly = false } = {}) {
  if (isEnemy) return { accept: false, reason: 'ratujemo protiv predlagača' };
  if (relation < threshold) return { accept: false, reason: `odnos ${Math.round(relation)} < ${threshold}` };
  if (!need) return { accept: false, reason: 'prolaz nije vojno potreban' };
  if (targetsAlly) return { accept: false, reason: 'prolaz bi bio usmjeren protiv našeg saveznika' };
  if (!interest) return { accept: false, reason: 'nemamo interes da damo prolaz' };
  return { accept: true, reason: `odnos ${Math.round(relation)} >= ${threshold}, ${interest}` };
}

export { PASSAGE_HOSTILE_RELATION, decidePassageOffer, resolvePassageInterest, resolvePassageNeed };
