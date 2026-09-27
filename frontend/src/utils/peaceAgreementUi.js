import {
  clauseParticipantIds,
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  validatePeaceClauseDraft
} from './peaceClauseDraftUi.js';

function resolveParticipantName(participants, participantId) {
  return participants.find((participant) => Number(participant.id) === Number(participantId))?.stateName ?? `#${participantId}`;
}

function resolvePeaceAgreementConsequences({ draft, activeParticipants, sides, activeBattles, signatoryIds, exitingIds, clauses }) {
  const isCeasefire = draft.scope === 'ceasefire';
  const effectiveExitingIds = isCeasefire
    ? []
    : draft.scope === 'comprehensive'
      ? activeParticipants.map((participant) => participant.id)
      : exitingIds;
  const exitingSet = new Set(effectiveExitingIds.map(Number));
  const affectedBattles = draft.scope === 'comprehensive' || isCeasefire
    ? activeBattles
    : activeBattles.filter(
        (battle) => exitingSet.has(battle.attackerParticipantId) || exitingSet.has(battle.defenderParticipantId)
      );
  const remainingBySide = Object.fromEntries(
    ['A', 'B'].map((side) => [side, sides[side].participants.filter((participant) =>
      participant.status === 'active' && !exitingSet.has(participant.id)).length])
  );
  const signatorySet = new Set(signatoryIds.map(Number));
  const hasBothSideSignatories = ['A', 'B'].every((side) =>
    activeParticipants.some((participant) => participant.side === side && signatorySet.has(participant.id))
  );
  const clausesHaveSigningActors = clauses.every((clause) =>
    clauseParticipantIds(clause).every((participantId) => signatorySet.has(Number(participantId)))
  );
  const willEndWar = !isCeasefire &&
    (draft.scope === 'comprehensive' || remainingBySide.A === 0 || remainingBySide.B === 0);
  const hasValidConsequence = isCeasefire
    ? Number(draft.ceasefireDurationMonths) >= 3 && Number(draft.ceasefireDurationMonths) % 3 === 0
    : effectiveExitingIds.length > 0;

  return { isCeasefire, effectiveExitingIds, affectedBattles, remainingBySide, hasBothSideSignatories,
    clausesHaveSigningActors, willEndWar, hasValidConsequence };
}

export {
  clauseTypeOptions,
  createEmptyClauseDraft,
  normalizePeaceClausePayload,
  resolvePeaceAgreementConsequences,
  resolveParticipantName,
  validatePeaceClauseDraft
};
