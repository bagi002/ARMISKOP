import { useMemo } from 'react';
import useSimulationMapRecord from './useSimulationMapRecord';
import { buildBattleMapContext, computeBattlePlacementPreview } from '../utils/battleMapPlacementUi.js';
import { resolveTerritorialStateId } from '../utils/battleTerritorialActorUi.js';

// Mapa u wizard-u bitke: pregled podrucja racuna isti algoritam kao server.
function useBattleWizardMap({ simulationId, sides, draft }) {
  const { status, record } = useSimulationMapRecord(simulationId);
  const context = useMemo(() => buildBattleMapContext(record), [record]);
  const attackerStateId = Number(resolveTerritorialStateId(sides, draft, 'attacker')) || null;
  const defenderStateId = Number(resolveTerritorialStateId(sides, draft, 'defender')) || null;
  const { mapPlacement, frontWidth, targetTerritory, backlineTerritory } = draft;
  const preview = useMemo(
    () => computeBattlePlacementPreview(context, {
      attackerStateId,
      defenderStateId,
      placement: mapPlacement,
      frontWidth,
      targetTerritory: Number(targetTerritory) || 0,
      backlineTerritory: Number(backlineTerritory) || 0
    }),
    [context, attackerStateId, defenderStateId, mapPlacement, frontWidth, targetTerritory, backlineTerritory]
  );

  return { status, record, context, preview, attackerStateId, defenderStateId };
}

export default useBattleWizardMap;
