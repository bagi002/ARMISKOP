import { useRef, useState } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useArmyFormations from '../../../hooks/useArmyFormations';
import useEscapeLayer from '../../../hooks/useEscapeLayer';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import ArmyMapDesk from '../map/ArmyMapDesk';
import ArmyTree from '../tree/ArmyTree';
import ArmyTreeActions from '../tree/ArmyTreeActions';
import FormationArmyPanel from './FormationArmyPanel';
import FormationBoard from './FormationBoard';
import FormationMap from './FormationMap';
import FormationSelectionPanel from './FormationSelectionPanel';
import FormationToolbar from './FormationToolbar';

// Raspored vojske (REQ-SW-1361, REQ-SW-1370, REQ-SW-1375): Stablo, Karta ili Spisak, uz radnje za izbor na istom ekranu.
// Izbor je zajednički svim prikazima; bez izbora ploča nosi radnje cijele vojske, a Karta reorganizaciju.
// Stablo se jednim klikom otvara preko cijelog ekrana, gdje ploču izbora mijenja traka radnji.
function ArmyFormationsView({ army, commandCenter, nodeActions, incomingByNode, isSaving, onGroupBatch, onOpenWeapons, onOpenProcurement, layout, onLayoutChange, missingNode }) {
  const { ownsState } = useMultiplayer();
  const { simulationId, stateColor } = commandCenter;
  const isMap = layout === 'map';
  const isTree = !isMap && layout !== 'list';
  const formations = useArmyFormations({ army, commandCenter, simulationId, canCommand: ownsState, isMap });
  const [mode, setMode] = useState('position');
  const [isFullWanted, setFull] = useState(false);
  const [centerRequest, setCenterRequest] = useState(0);
  const panelRef = useRef(null);
  const { selection, summary } = formations;
  const hasSelection = summary.roots.length > 0;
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
  const center = () => setCenterRequest((value) => value + 1);
  const showOnMap = () => { center(); onLayoutChange('map'); };
  const actions = { formations, commandCenter, nodeActions, isSaving, onMove: moveTo, onCreateFormation: createFormation };

  return (
    <div className={`ks-formation-desk${isFull ? ' is-full' : ''}`}>
      <FormationToolbar formations={formations} layout={layout} onLayoutChange={onLayoutChange} mode={mode} onModeChange={setMode}
        onCreate={nodeActions.onCreateRootGroup} missingNode={missingNode} />
      <div className={`ks-formations ${isMap ? 'is-map' : isTree ? 'is-tree' : 'is-list'}`}>
        {isTree ? (
          <ArmyTree formations={formations} army={army} isFull={isFull} isSaving={isSaving} incomingByNode={incomingByNode} stateColor={stateColor}
            onFullChange={setFull} onMove={moveTo} onCreateChild={nodeActions.onCreateChild} onCreateFormation={createFormation} onFocusPanel={focusPanel} onOpenWeapons={onOpenWeapons} />
        ) : null}
        {layout === 'list' ? <FormationBoard formations={formations} army={army} mode={mode} isSaving={isSaving} stateColor={stateColor} onMove={moveTo} onOpenWeapons={onOpenWeapons} /> : null}
        {isMap ? (
          <ArmyMapDesk formations={formations} army={army} simulationId={simulationId} isSaving={isSaving} centerRequest={centerRequest} onCenter={center}
            onMove={moveTo} onBatch={onGroupBatch} onCreateFormation={createFormation} onOpenList={() => onLayoutChange('list')} />
        ) : null}
        {isFull && hasSelection ? <ArmyTreeActions ref={panelRef} {...actions} /> : null}
        {isFull || isMap ? null : (
          <div className="ks-formations-side">
            {isTree ? null : <FormationMap isCompact formations={formations} armyId={army.id} centerRequest={centerRequest} />}
            {hasSelection ? (
              <FormationSelectionPanel ref={panelRef} {...actions} onBatch={onGroupBatch} onCenter={isTree ? showOnMap : center} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
            ) : (
              <FormationArmyPanel formations={formations} commandCenter={commandCenter} nodeActions={nodeActions} incomingByNode={incomingByNode} isSaving={isSaving}
                onOpenMap={() => onLayoutChange('map')} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} />
            )}
          </div>
        )}
      </div>
      <p className="visually-hidden" role="status">{hasSelection ? `Izabrano grupa: ${formatRoundedNumber(summary.roots.length)}` : ''}</p>
    </div>
  );
}

export default ArmyFormationsView;
