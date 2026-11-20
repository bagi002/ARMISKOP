import { useState } from 'react';
import FoundCityModal from './FoundCityModal';

// Kartica na Upravljanju: osnivanje novog grada (REQ-SW-542). Samo igrac, nikad AI.
function FoundCityCard({ simulationId, stateId, onDone }) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <section className="panel-card state-found-city-card">
        <h3>Novi grad</h3>
        <p className="muted-text">
          Osnovaj naselje na praznoj celiji koju drzis (i okupiranoj). Start: 0 stanovnika, 0 infrastrukture,
          bez troska.
        </p>
        <button type="button" className="button primary" onClick={() => setOpen(true)}>
          Osnovaj grad...
        </button>
      </section>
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
