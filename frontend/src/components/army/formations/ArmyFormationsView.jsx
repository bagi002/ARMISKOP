import { useEffect, useState } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useArmyFormations from '../../../hooks/useArmyFormations';
import useEscapeLayer from '../../../hooks/useEscapeLayer';
import useFormationArea from '../../../hooks/useFormationArea';
import useFormationBorders from '../../../hooks/useFormationBorders';
import useFormationTask from '../../../hooks/useFormationTask';
import { formatRoundedNumber } from '../../../utils/displayNumber';
import ArmyMapDesk from '../map/ArmyMapDesk';
import ArmyTaskPanel from '../task/ArmyTaskPanel';
import ArmyTree from '../tree/ArmyTree';
import ArmyTreeActions from '../tree/ArmyTreeActions';
import FormationBoard from './FormationBoard';
import FormationHead from './FormationHead';
import FormationMap from './FormationMap';

// Raspored vojske (REQ-SW-1361, REQ-SW-1370, REQ-SW-1375, REQ-SW-1417): zaglavlje sa prikazom i vidom vojske, ispod njega
// Stablo, Karta ili Spisak, a desno uvijek jedna ploča sa jednim poslom. Izbor, pretraga i vid vojske su zajednički prikazima.
// Stablo se jednim klikom otvara preko cijelog ekrana, gdje ploču mijenja traka radnji.
function ArmyFormationsView({ army, commandCenter, nodeActions, incomingByNode, isSaving, onGroupBatch, onOpenWeapons, onOpenProcurement, layout, initialSort, onLayoutChange, missingNode }) {
  const { ownsState } = useMultiplayer();
  const { simulationId, stateColor } = commandCenter;
  const isMap = layout === 'map';
  const isTree = !isMap && layout !== 'list';
  const base = useArmyFormations({ army, commandCenter, simulationId, canCommand: ownsState, isMap, isList: layout === 'list', initialSort });
  const area = useFormationArea({ formations: base, simulationId, onBatch: onGroupBatch });
  const [isMapLocked, setMapLocked] = useState(false);
  const borders = useFormationBorders({ formations: base, isMap, isLocked: Boolean(isMapLocked || area.isDrawing || area.plan), onBatch: onGroupBatch });
  const [mode, setMode] = useState('position');
  const [isFullWanted, setFull] = useState(false);
  const [centerRequest, setCenterRequest] = useState({ key: 0, target: 'army' });
  const isFull = isTree && isFullWanted;
  const work = useFormationTask({ formations: base, area, borders, isMap, isFull });
  const { formations, focusPanel, panelRef } = work;
  const { selection, summary } = formations;
  const hasSelection = summary.roots.length > 0;
  useEscapeLayer(isFull, () => setFull(false));
  // Prostor se crta samo na Karti; odlazak sa nje prekida započeto crtanje.
  useEffect(() => { if (!isMap) area.cancel(); }, [isMap]); // eslint-disable-line react-hooks/exhaustive-deps

  const moveTo = (groupIds, parentGroupId, removeEmptied = false) => onGroupBatch({
    action: 'move', moves: groupIds.map((groupId) => ({ groupId, parentGroupId })), removeEmptied
  });
  const createFormation = async (options) => {
    const outcome = await onGroupBatch({ action: 'createFormation', groupIds: summary.roots, ...options });
    if (outcome?.formationId) selection.replace([Number(outcome.formationId)]);
    return outcome;
  };
  const center = (target = 'army') => setCenterRequest(({ key }) => ({ key: key + 1, target }));
  const openMap = () => onLayoutChange('map');
  // „Zadaj prostor“ iz Stabla i Spiska prelazi na Kartu i odmah počinje crtanje.
  const openArea = () => {
    if (!isMap) { center('selection'); openMap(); }
    work.open('area');
    if (!area.saved) area.draw();
  };
  const panel = {
    work, area, borders, army, commandCenter, nodeActions, incomingByNode, simulationId, isSaving, isMap, isTree, panelRef, onArea: openArea, onBatch: onGroupBatch, onMove: moveTo,
    onCreateFormation: createFormation, onOpenMap: openMap, onOpenWeapons, onOpenProcurement
  };
  const showSelection = () => { center('selection'); if (isTree) openMap(); };

  return (
    <div className={`ks-formation-desk ${isMap ? 'is-map' : isTree ? 'is-tree' : 'is-list'}${isFull ? ' is-full' : ''}`}>
      <FormationHead formations={formations} layout={layout} onLayoutChange={onLayoutChange} onCreate={nodeActions.onCreateRootGroup} missingNode={missingNode} />
      {isTree ? (
        <ArmyTree formations={formations} army={army} isFull={isFull} isSaving={isSaving} incomingByNode={incomingByNode} stateColor={stateColor}
          onFullChange={setFull} onMove={moveTo} onCreateChild={nodeActions.onCreateChild} onCreateFormation={createFormation} onFocusPanel={focusPanel} onOpenWeapons={onOpenWeapons} />
      ) : null}
      {layout === 'list' ? (
        <div className="ks-formation-list">
          <FormationBoard formations={formations} army={army} mode={mode} isSaving={isSaving} stateColor={stateColor} onModeChange={setMode} onMove={moveTo} onOpenWeapons={onOpenWeapons} />
          <FormationMap isCompact formations={formations} armyId={army.id} centerRequest={centerRequest} />
        </div>
      ) : null}
      {isMap ? <ArmyMapDesk {...panel} centerRequest={centerRequest} onCenter={center} onLockChange={setMapLocked} /> : null}
      {isFull && hasSelection ? (
        <ArmyTreeActions ref={panelRef} formations={formations} commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving} onMove={moveTo} onCreateFormation={createFormation} />
      ) : null}
      {isFull || isMap ? null : <ArmyTaskPanel {...panel} onCenter={showSelection} onTargetOrder={isTree ? showSelection : null} />}
      <p className="visually-hidden" role="status">{hasSelection ? `Izabrano grupa: ${formatRoundedNumber(summary.roots.length)}` : ''}</p>
    </div>
  );
}

export default ArmyFormationsView;
