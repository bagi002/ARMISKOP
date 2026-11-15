import { useState } from 'react';
import ArmyOrgChart from '../ArmyOrgChart';
import ArmyNodePopup from './ArmyNodePopup';

// Pod-kartica "Raspored": dijagram cele vojske zauzima ceo prostor; desni klik na karticu bira cvor i
// otvara iskacuci prozor sa zaglavljem i akcijama tog cvora (REQ-SW-271, REQ-SW-483, REQ-SW-502).
// Plocica kategorije i dvoklik na karticu dijagrama otvaraju Naoruzanje tog cvora (REQ-SW-484).
function ArmyStructureView({ commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onOpenWeapons }) {
  const [isPopupOpen, setIsPopupOpen] = useState(false);
  const openNodeMenu = (nodeId) => {
    commandCenter.selectNode(nodeId);
    setIsPopupOpen(true);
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
        onNodeMenu={openNodeMenu}
      />
      {isPopupOpen ? (
        <ArmyNodePopup commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving}
          onOpenWeapons={onOpenWeapons} onClose={() => setIsPopupOpen(false)} />
      ) : null}
    </div>
  );
}

export default ArmyStructureView;
