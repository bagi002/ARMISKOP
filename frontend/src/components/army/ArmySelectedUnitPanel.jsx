import { forwardRef } from 'react';
import ArmyNodeHeader from './node/ArmyNodeHeader';
import { GameButton } from '../ui';

// Izabrana jedinica pored rasporeda (REQ-SW-957, ranije iskačući panel REQ-SW-502): uvijek vidljivo zaglavlje
// izabranog čvora sa radnjama, formacijom i pločicama kategorija; pločica i dugme otvaraju Naoružanje tog čvora.
const ArmySelectedUnitPanel = forwardRef(function ArmySelectedUnitPanel({ commandCenter, nodeActions, isSaving, onOpenWeapons, hidden, incomingByNode, desk }, ref) {
  return (
    <aside ref={ref} hidden={hidden} className="ui-panel army-selected-panel" aria-label="Izabrana jedinica" tabIndex={-1}>
      <span className="ui-eyebrow">Izabrana jedinica</span>
      <ArmyNodeHeader commandCenter={commandCenter} nodeActions={nodeActions} isSaving={isSaving} incomingByNode={incomingByNode} hideTrail={desk}
        onSelectCategory={(category) => onOpenWeapons({ cat: category })} />
      <GameButton className="army-selected-weapons" disabled={isSaving} onClick={() => onOpenWeapons()}>Naoružanje jedinice ›</GameButton>
    </aside>
  );
});

export default ArmySelectedUnitPanel;
