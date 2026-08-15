import { resolveParticipantById } from './battleParticipantUi.js';

function resolveOpposingStateIds(sides, sideKey) {
  const opposing = sideKey === 'A' ? sides.B.participants : sides.A.participants;

  return new Set(
    opposing.filter((participant) => participant.status === 'active').map((participant) => participant.stateId)
  );
}

// Konfederacija nema sopstvenu teritoriju, pa bitku nosi jedna njena clanica koja
// nije na suprotnoj strani rata. Time je moguc i gradjanski rat protiv clanice.
function resolveTerritorialOptions(sides, confederationMembers, participantId) {
  const participant = resolveParticipantById(sides, participantId);

  if (!participant || participant.participantType !== 'confederation') {
    return [];
  }

  const enemyStateIds = resolveOpposingStateIds(sides, participant.side);

  return (confederationMembers?.[participant.stateId] ?? []).map((member) => ({
    ...member,
    isEnemy: enemyStateIds.has(member.stateId)
  }));
}

function requiresTerritorialActor(sides, participantId) {
  return resolveParticipantById(sides, participantId)?.participantType === 'confederation';
}

function resolveTerritorialStateId(sides, draft, role) {
  const participantId = role === 'attacker' ? draft.attackerParticipantId : draft.defenderParticipantId;
  const participant = resolveParticipantById(sides, participantId);

  if (!participant) {
    return null;
  }

  if (participant.participantType !== 'confederation') {
    return participant.stateId;
  }

  const selected = role === 'attacker' ? draft.attackerTerritorialStateId : draft.defenderTerritorialStateId;

  return selected ? Number(selected) : null;
}

export { requiresTerritorialActor, resolveOpposingStateIds, resolveTerritorialOptions, resolveTerritorialStateId };
