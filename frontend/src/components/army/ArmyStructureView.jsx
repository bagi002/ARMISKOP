import { useRef, useState } from 'react';
import { GameButton, GameTabs } from '../ui';
import ArmyNodeTrail from './ArmyNodeTrail';
import ArmyOrgChart from '../ArmyOrgChart';
import ArmySelectedUnitPanel from './ArmySelectedUnitPanel';
import ArmyFormationsView from './formations/ArmyFormationsView';

const LAYOUTS = Object.freeze([
  { key: 'formations', label: 'Formacije', hint: 'Spisak jedinica po formacijama, karta i radnje za više jedinica' },
  { key: 'chart', label: 'Šema', hint: 'Dijagram cijele vojske' }
]);

// Pod-kartica "Raspored" (REQ-SW-271, REQ-SW-483, REQ-SW-957): dijagram vojske je glavni panel, a desno je stalno
// vidljiva izabrana jedinica sa radnjama. Klik bira čvor, desni klik ga bira i prebacuje fokus na panel jedinice,
// a pločica kategorije i dvoklik na karticu otvaraju Naoružanje tog čvora (REQ-SW-484). ?node= dolazi i sa mape (#471).
// Na Komandnom stolu se prvo otvaraju Formacije (REQ-SW-1361), a dijagram je u prikazu Šema (?layout=chart).
function ArmyStructureView({
  army, commandCenter, incomingByNode, isSaving, nodeActions, onMoveGroup, onGroupBatch, onOpenWeapons, onOpenProcurement, desk, missingNode, layout = 'chart', onLayoutChange
}) {
  const [wide, setWide] = useState(false);
  const panelRef = useRef(null);
  const focusNode = (nodeId) => {
    commandCenter.selectNode(nodeId);
    if (wide) setWide(false);
    else panelRef.current?.focus();
  };

  const layoutSwitch = desk ? <GameTabs asFilter label="Prikaz rasporeda" tabs={LAYOUTS} activeKey={layout} onChange={onLayoutChange} /> : null;
  if (desk && layout === 'formations') {
    return (
      <ArmyFormationsView army={army} commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving} missingNode={missingNode}
        onGroupBatch={onGroupBatch} onOpenWeapons={onOpenWeapons} onOpenProcurement={onOpenProcurement} layoutSwitch={layoutSwitch} />
    );
  }

  return (
    <>
      {desk ? (
        <ArmyNodeTrail commandCenter={commandCenter} missingNode={missingNode} lead={layoutSwitch}>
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
