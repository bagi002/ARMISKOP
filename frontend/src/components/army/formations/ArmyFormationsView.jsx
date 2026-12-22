import { useState } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useArmyFormations from '../../../hooks/useArmyFormations';
import FormationBoard from './FormationBoard';
import FormationMap from './FormationMap';
import FormationSelectionPanel from './FormationSelectionPanel';
import FormationRegroupPanel from './FormationRegroupPanel';
import FormationToolbar from './FormationToolbar';

// Površina „Formacije“ (REQ-SW-1361): spisak svih jedinica po formacijama, karta i radnje za izbor na jednom ekranu.
// Izbor je zajednički za spisak i kartu; bez izbora desno dole stoji prostorna provjera (REQ-SW-1362).
function ArmyFormationsView({ army, commandCenter, nodeActions, isSaving, onGroupBatch, onOpenWeapons, onOpenProcurement, layoutSwitch, missingNode }) {
  const { ownsState } = useMultiplayer();
  const { simulationId } = commandCenter;
  const formations = useArmyFormations({ army, commandCenter, simulationId, canCommand: ownsState });
  const [mode, setMode] = useState('position');
  const [centerRequest, setCenterRequest] = useState(0);
  const { selection, summary } = formations;
  const hasSelection = summary.roots.length > 0;

  const moveTo = (groupIds, parentGroupId, removeEmptied = false) => onGroupBatch({
    action: 'move', moves: groupIds.map((groupId) => ({ groupId, parentGroupId })), removeEmptied
  });
  const createFormation = async ({ name, removeEmptied }) => {
    const outcome = await onGroupBatch({ action: 'createFormation', groupIds: summary.roots, name, removeEmptied });
    if (outcome?.formationId) selection.replace([Number(outcome.formationId)]);
    return outcome;
  };

  return (
    <>
      <FormationToolbar formations={formations} mode={mode} onModeChange={setMode} onCreate={nodeActions.onCreateRootGroup} missingNode={missingNode}>
        {layoutSwitch}
      </FormationToolbar>
      <div className="ks-formations">
        <FormationBoard formations={formations} army={army} mode={mode} isSaving={isSaving} stateColor={commandCenter.stateColor}
          onMove={moveTo} onOpenWeapons={onOpenWeapons} />
        <div className="ks-formations-side">
          <FormationMap formations={formations} armyId={army.id} centerRequest={centerRequest} hasSelection={hasSelection} />
          {hasSelection ? (
            <FormationSelectionPanel formations={formations} commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving}
              onBatch={onGroupBatch} onMove={moveTo} onCreateFormation={createFormation} onCenter={() => setCenterRequest((value) => value + 1)}
              onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
          ) : (
            <FormationRegroupPanel formations={formations} isSaving={isSaving} onBatch={onGroupBatch} />
          )}
        </div>
      </div>
    </>
  );
}

export default ArmyFormationsView;
