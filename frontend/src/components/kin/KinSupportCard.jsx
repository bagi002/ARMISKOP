import { useState } from 'react';
import { GameButton, GamePanel } from '../ui';
import KinSupportPanel from './KinSupportPanel';

// Ulaz na kartici Odnosi; podaci se ucitavaju tek kada igrac otvori panel.
function KinSupportCard({ simulationId, stateId }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <GamePanel chamfered={false} eyebrow="Odluke" title="Sunarodnici u drugim drzavama" className="kin-card">
      <div className="kin-row">
        <p className="ui-muted">Vlada u egzilu, finansiran ustanak i udio rodjenih u tudjim gradovima.</p>
        <GameButton variant={isOpen ? 'ghost' : 'primary'} aria-expanded={isOpen} onClick={() => setOpen(!isOpen)}>
          {isOpen ? 'Zatvori' : 'Pomozi sunarodnicima'}
        </GameButton>
      </div>
      {isOpen ? <KinSupportPanel key={stateId} simulationId={simulationId} stateId={stateId} /> : null}
    </GamePanel>
  );
}

export default KinSupportCard;
