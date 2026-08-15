function resolveParticipantById(sides, participantId) {
  return (
    [...sides.A.participants, ...sides.B.participants].find(
      (participant) => Number(participant.id) === Number(participantId)
    ) ?? null
  );
}

function resolveSideForcesForParticipant(sides, forces, participantId) {
  const participant = resolveParticipantById(sides, participantId);

  if (!participant) {
    return [];
  }

  const sideParticipantIds = new Set(
    (participant.side === 'A' ? sides.A.participants : sides.B.participants)
      .filter((entry) => entry.status === 'active')
      .map((entry) => entry.id)
  );

  return forces.filter((force) => sideParticipantIds.has(force.participantId));
}

export { resolveParticipantById, resolveSideForcesForParticipant };
