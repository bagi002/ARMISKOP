import { useRef } from 'react';
import ArmyOrgChart from '../ArmyOrgChart';
import ArmySelectedUnitPanel from './ArmySelectedUnitPanel';

// Pod-kartica "Raspored" (REQ-SW-271, REQ-SW-483, REQ-SW-957): dijagram vojske je glavni panel, a desno je stalno
// vidljiva izabrana jedinica sa radnjama. Klik bira čvor, desni klik ga bira i prebacuje fokus na panel jedinice,
// a pločica kategorije i dvoklik na karticu otvaraju Naoružanje tog čvora (REQ-SW-484). ?node= dolazi i sa mape (#471).
function ArmyStructureView({ commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onOpenWeapons }) {
  const panelRef = useRef(null);
  const focusNode = (nodeId) => {
    commandCenter.selectNode(nodeId);
    panelRef.current?.focus();
  };

  return (
    <div className="army-structure-view">
      <ArmyOrgChart
        commandCenter={commandCenter}
        incomingByNode={incomingByNode}
        isSaving={isSaving}
        onCreateRootGroup={nodeActions.onCreateRootGroup}
        onMoveGroup={onMoveGroup}
        onOpenNode={(nodeId) => onOpenWeapons({ node: nodeId })}
        onNodeMenu={focusNode}
      />
      <ArmySelectedUnitPanel ref={panelRef} commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving}
        onOpenWeapons={onOpenWeapons} />
    </div>
  );
}

export default ArmyStructureView;
