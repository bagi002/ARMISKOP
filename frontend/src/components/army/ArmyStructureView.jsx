import { useRef } from 'react';
import ArmyOrgChart from '../ArmyOrgChart';
import ArmySelectedUnitPanel from './ArmySelectedUnitPanel';
import ArmyFormationsView from './formations/ArmyFormationsView';

// Pod-kartica "Raspored": na Komandnom stolu stablo organizacije ili spisak sa kartom i radnjama (REQ-SW-1361, REQ-SW-1370),
// a u ranijem prikazu dijagram sa izabranom jedinicom desno (REQ-SW-271, REQ-SW-483, REQ-SW-957).
function ArmyStructureView({
  army, commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onGroupBatch, onOpenWeapons, onOpenProcurement, desk, missingNode, layout, initialSort, onLayoutChange
}) {
  if (desk) {
    return (
      <ArmyFormationsView army={army} commandCenter={commandCenter} nodeActions={nodeActions} incomingByNode={incomingByNode} isSaving={isSaving} missingNode={missingNode}
        onGroupBatch={onGroupBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} layout={layout} initialSort={initialSort} onLayoutChange={onLayoutChange} />
    );
  }
  return <ArmyChartView {...{ commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onOpenWeapons }} />;
}

// Klik bira čvor, desni klik ga bira i prebacuje fokus na panel jedinice, a pločica kategorije i dvoklik otvaraju Naoružanje (REQ-SW-484).
function ArmyChartView({ commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onOpenWeapons }) {
  const panelRef = useRef(null);
  const focusNode = (nodeId) => {
    commandCenter.selectNode(nodeId);
    panelRef.current?.focus();
  };
  return (
    <div className="army-structure-view">
      <ArmyOrgChart commandCenter={commandCenter} incomingByNode={incomingByNode} isSaving={isSaving} onCreateRootGroup={nodeActions.onCreateRootGroup}
        onMoveGroup={onMoveGroup} onOpenNode={(nodeId) => onOpenWeapons({ node: nodeId })} onNodeMenu={focusNode} />
      <ArmySelectedUnitPanel ref={panelRef} commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving} onOpenWeapons={onOpenWeapons}
        incomingByNode={incomingByNode} />
    </div>
  );
}

export default ArmyStructureView;
