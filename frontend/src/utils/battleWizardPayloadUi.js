import { resolveTerritorialStateId } from './battleTerritorialActorUi.js';

function buildBattleSubmitPayload(draft, sides, hasMap) {
  return {
    name: draft.name.trim(),
    attackerParticipantId: Number(draft.attackerParticipantId),
    defenderParticipantId: Number(draft.defenderParticipantId),
    attackerTerritorialStateId: resolveTerritorialStateId(sides, draft, 'attacker'),
    defenderTerritorialStateId: resolveTerritorialStateId(sides, draft, 'defender'),
    targetTerritory: Number(draft.targetTerritory),
    backlineTerritory: Number(draft.backlineTerritory),
    attackerGroupIds: draft.attackerGroupIds,
    defenderGroupIds: draft.defenderGroupIds,
    ...(hasMap && draft.mapPlacement
      ? { mapPlacement: { x: draft.mapPlacement.x, y: draft.mapPlacement.y, widthFactor: draft.frontWidth } }
      : {})
  };
}

export { buildBattleSubmitPayload };
