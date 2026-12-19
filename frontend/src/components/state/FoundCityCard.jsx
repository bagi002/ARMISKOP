import { useState } from 'react';
import FoundCityModal from './FoundCityModal';
import { GameButton, GamePanel } from '../ui';


// Kartica na Upravljanju: osnivanje novog grada (REQ-SW-542). Samo igrac, nikad AI.
function FoundCityCard({ simulationId, stateId, onDone }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <GamePanel chamfered={false} className="state-found-city-card">
        <h3>Novi grad</h3>
        <p className="ui-muted">
          Osnovaj naselje na praznoj ćeliji koju držiš (i okupiranoj). Start: 0 stanovnika, 0 infrastrukture,
          bez troška.
        </p>
        <GameButton variant="primary" onClick={() => setOpen(true)}>
          Osnuj grad...
        </GameButton>
      </GamePanel>
      {open ? (
        <FoundCityModal
          simulationId={simulationId}
          stateId={stateId}
          onClose={() => setOpen(false)}
          onCreated={() => onDone?.()}
        />
      ) : null}
    </>
  );
}

export default FoundCityCard;
