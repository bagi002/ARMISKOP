function resolveParticipantById(sides, participantId) {
  return (
    [...sides.A.participants, ...sides.B.participants].find(
      (participant) => Number(participant.id) === Number(participantId)
    ) ?? null
  );
}

// UN nije ucesnik rata; njegove vojske podrzavaju samo stranu rata iz vazeceg mandata UN rezolucije.
function resolveSideForcesForParticipant(sides, forces, participantId, { includeUnForces = true } = {}) {
  const participant = resolveParticipantById(sides, participantId);

  if (!participant) {
    return [];
  }

  const sideParticipantIds = new Set(
    (participant.side === 'A' ? sides.A.participants : sides.B.participants)
      .filter((entry) => entry.status === 'active')
      .map((entry) => entry.id)
  );

  return forces.filter(
    (force) =>
      sideParticipantIds.has(force.participantId) ||
      (includeUnForces && force.isUnContingent && force.mandateSide === participant.side)
  );
}

// Odbrambeni mandat UN vojske ne dozvoljava ucesce u napadu (REQ-SW-783).
function resolveAttackerForces(sides, forces, participantId) {
  const mayAttack = !forces.some((force) => force.isUnContingent && force.mandateMissionMode === 'defend_only');
  return resolveSideForcesForParticipant(sides, forces, participantId, { includeUnForces: mayAttack });
}

function resolveUnForcesAvailableForBattleSide(battle, side) {
  return !battle.unContingentSide || battle.unContingentSide === side;
}

export { resolveAttackerForces, resolveParticipantById, resolveSideForcesForParticipant, resolveUnForcesAvailableForBattleSide };
