import { useRef, useState } from 'react';
import { GameButton } from '../ui';
import ArmyNodeTrail from './ArmyNodeTrail';
import ArmyOrgChart from '../ArmyOrgChart';
import ArmySelectedUnitPanel from './ArmySelectedUnitPanel';

// Pod-kartica "Raspored" (REQ-SW-271, REQ-SW-483, REQ-SW-957): dijagram vojske je glavni panel, a desno je stalno
// vidljiva izabrana jedinica sa radnjama. Klik bira čvor, desni klik ga bira i prebacuje fokus na panel jedinice,
// a pločica kategorije i dvoklik na karticu otvaraju Naoružanje tog čvora (REQ-SW-484). ?node= dolazi i sa mape (#471).
function ArmyStructureView({ commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onOpenWeapons, desk, missingNode }) {
  const [wide, setWide] = useState(false);
  const panelRef = useRef(null);
  const focusNode = (nodeId) => {
    commandCenter.selectNode(nodeId);
    if (wide) setWide(false);
    else panelRef.current?.focus();
  };

  return (
    <>
      {desk ? (
        <ArmyNodeTrail commandCenter={commandCenter} missingNode={missingNode}>
          <GameButton size="small" aria-pressed={wide} onClick={() => setWide((value) => !value)}>
            {wide ? 'Prikaži detalj jedinice' : 'Proširi raspored'}
          </GameButton>
        </ArmyNodeTrail>
      ) : null}
      <div className={`army-structure-view${wide ? ' is-wide' : ''}`}>
        <ArmyOrgChart
          commandCenter={commandCenter}
          incomingByNode={incomingByNode}
          isSaving={isSaving}
          onCreateRootGroup={nodeActions.onCreateRootGroup}
          onMoveGroup={onMoveGroup}
          onOpenNode={(nodeId) => onOpenWeapons({ node: nodeId })}
          onNodeMenu={focusNode}
          hasLocate={desk}
        />
        <ArmySelectedUnitPanel ref={panelRef} commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving}
          onOpenWeapons={onOpenWeapons} hidden={wide} incomingByNode={incomingByNode} desk={desk} />
      </div>
    </>
  );
}

export default ArmyStructureView;
