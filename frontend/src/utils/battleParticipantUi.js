function resolveParticipantById(sides, participantId) {
  return (
    [...sides.A.participants, ...sides.B.participants].find(
      (participant) => Number(participant.id) === Number(participantId)
    ) ?? null
  );
}

// UN nije ucesnik rata, ali njegove vojske mogu podrzati bilo koju stranu bitke.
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
    (force) => sideParticipantIds.has(force.participantId) || (includeUnForces && force.isUnContingent)
  );
}

function resolveUnForcesAvailableForBattleSide(battle, side) {
  return !battle.unContingentSide || battle.unContingentSide === side;
}

export { resolveParticipantById, resolveSideForcesForParticipant, resolveUnForcesAvailableForBattleSide };
