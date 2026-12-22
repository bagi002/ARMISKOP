import { useRef, useState } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useArmyFormations from '../../../hooks/useArmyFormations';
import useEscapeLayer from '../../../hooks/useEscapeLayer';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import ArmyTree from '../tree/ArmyTree';
import ArmyTreeActions from '../tree/ArmyTreeActions';
import FormationArmyPanel from './FormationArmyPanel';
import FormationBoard from './FormationBoard';
import FormationMap from './FormationMap';
import FormationSelectionPanel from './FormationSelectionPanel';
import FormationToolbar from './FormationToolbar';

// Raspored vojske (REQ-SW-1361, REQ-SW-1370): Stablo ili Spisak, karta i radnje za izbor na jednom ekranu.
// Izbor je zajednički svim prikazima; bez izbora ploča nosi radnje cijele vojske i prostornu provjeru (REQ-SW-1362).
// Stablo se jednim klikom otvara preko cijelog ekrana, gdje ploču izbora mijenja traka radnji.
function ArmyFormationsView({ army, commandCenter, nodeActions, incomingByNode, isSaving, onGroupBatch, onOpenWeapons, onOpenProcurement, layout, onLayoutChange, missingNode }) {
  const { ownsState } = useMultiplayer();
  const { simulationId, stateColor } = commandCenter;
  const formations = useArmyFormations({ army, commandCenter, simulationId, canCommand: ownsState });
  const [mode, setMode] = useState('position');
  const [isFullWanted, setFull] = useState(false);
  const [centerRequest, setCenterRequest] = useState(0);
  const panelRef = useRef(null);
  const { selection, summary } = formations;
  const hasSelection = summary.roots.length > 0;
  const isTree = layout !== 'list';
  const isFull = isTree && isFullWanted;
  useEscapeLayer(isFull, () => setFull(false));

  const moveTo = (groupIds, parentGroupId, removeEmptied = false) => onGroupBatch({
    action: 'move', moves: groupIds.map((groupId) => ({ groupId, parentGroupId })), removeEmptied
  });
  const createFormation = async (options) => {
    const outcome = await onGroupBatch({ action: 'createFormation', groupIds: summary.roots, ...options });
    if (outcome?.formationId) selection.replace([Number(outcome.formationId)]);
    return outcome;
  };
  const focusPanel = () => globalThis.requestAnimationFrame?.(() => panelRef.current?.focus({ preventScroll: true }));
  const actions = { formations, commandCenter, nodeActions, isSaving, onMove: moveTo, onCreateFormation: createFormation };

  return (
    <div className={`ks-formation-desk${isFull ? ' is-full' : ''}`}>
      <FormationToolbar formations={formations} layout={layout} onLayoutChange={onLayoutChange} mode={mode} onModeChange={setMode}
        onCreate={nodeActions.onCreateRootGroup} missingNode={missingNode} />
      <div className={`ks-formations ${isTree ? 'is-tree' : 'is-list'}`}>
        {isTree ? (
          <ArmyTree formations={formations} army={army} isFull={isFull} isSaving={isSaving} incomingByNode={incomingByNode} stateColor={stateColor}
            onFullChange={setFull} onMove={moveTo} onCreateChild={nodeActions.onCreateChild} onCreateFormation={createFormation} onFocusPanel={focusPanel} onOpenWeapons={onOpenWeapons} />
        ) : (
          <FormationBoard formations={formations} army={army} mode={mode} isSaving={isSaving} stateColor={stateColor} onMove={moveTo} onOpenWeapons={onOpenWeapons} />
        )}
        {isFull && hasSelection ? <ArmyTreeActions ref={panelRef} {...actions} /> : null}
        <div className="ks-formations-side" hidden={isFull}>
          <FormationMap formations={formations} armyId={army.id} centerRequest={centerRequest} hasSelection={hasSelection} />
          {isFull ? null : hasSelection ? (
            <FormationSelectionPanel ref={panelRef} {...actions} onBatch={onGroupBatch} onCenter={() => setCenterRequest((value) => value + 1)}
              onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
          ) : (
            <FormationArmyPanel formations={formations} commandCenter={commandCenter} nodeActions={nodeActions} incomingByNode={incomingByNode} isSaving={isSaving}
              onBatch={onGroupBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
          )}
        </div>
      </div>
      <p className="visually-hidden" role="status">{hasSelection ? `Izabrano grupa: ${formatRoundedNumber(summary.roots.length)}` : ''}</p>
    </div>
  );
}

export default ArmyFormationsView;
