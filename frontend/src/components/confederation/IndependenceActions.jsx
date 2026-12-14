import { useState } from 'react';
import { declareIndependence } from '../../api/simulationIndependenceApi';
import FormRepublicModal from './FormRepublicModal';
import { GameButton } from '../ui';


// Proglasenje nezavisnosti (clanica) i formiranje republike (konfederacija) — REQ-SW-523, REQ-SW-528.
function IndependenceActions({ simulationId, state, canManage, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showFormRepublic, setShowFormRepublic] = useState(false);

  if (!canManage || state.isUnEntity) return null;

  const run = async (work) => {
    setBusy(true);
    try {
      await work();
      setError('');
      onDone?.();
    } catch (runError) {
      setError(runError.message);
    } finally {
      setBusy(false);
    }
  };

  if (state.confederation) {
    return (
      <section className="panel-card state-independence-card">
        <h3>Nezavisnost</h3>
        <p className="muted-text">
          Clanica konfederacije {state.confederation.name}. Proglasenje odmah prekida clanstvo; maticna
          konfederacija zatim bira rat ili mirno povlacenje. Nema perioda cekanja: i vracena republika moze
          ponovo proglasiti nezavisnost, osim dok vodi bitku u ratu u kojem ucestvuje konfederacija.
        </p>
        <GameButton variant="danger" disabled={busy} onClick={() => run(() => declareIndependence(simulationId, state.id))}
        >
          Proglasi nezavisnost
        </GameButton>
        {error ? <p className="form-message error">{error}</p> : null}
      </section>
    );
  }

  if (!state.isConfederation) return null;

  return (
    <>
      <section className="panel-card state-independence-card">
        <h3>Nova republika na federalnoj / clanickoj teritoriji</h3>
        <p className="muted-text">
          Otvori mapu i oznaci celije konfederacije ili clanica. Formiranje je administrativno; nacionalnost
          postojeceg stanovnistva se ne mijenja.
        </p>
        <GameButton variant="primary" disabled={busy} onClick={() => setShowFormRepublic(true)}>
          Formiraj republiku...
        </GameButton>
        {error ? <p className="form-message error">{error}</p> : null}
      </section>
      {showFormRepublic ? (
        <FormRepublicModal
          simulationId={simulationId}
          confederationStateId={state.id}
          memberStateIds={(state.members ?? []).map((member) => member.id)}
          onClose={() => setShowFormRepublic(false)}
          onCreated={() => onDone?.()}
        />
      ) : null}
    </>
  );
}

export default IndependenceActions;
