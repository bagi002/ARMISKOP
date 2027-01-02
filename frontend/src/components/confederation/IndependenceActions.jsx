import { useState } from 'react';
import { declareIndependence } from '../../api/simulationIndependenceApi';
import FormRepublicModal from './FormRepublicModal';
import IndependencePreview from './IndependencePreview';
import { GameButton, GameModal } from '../ui';


// Proglasenje nezavisnosti (clanica) i formiranje republike (konfederacija) — REQ-SW-523, REQ-SW-528.
function IndependenceActions({ simulationId, state, canManage, onDone }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [showFormRepublic, setShowFormRepublic] = useState(false);
  const [confirming, setConfirming] = useState(false);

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
          Članica konfederacije {state.confederation.name}. Proglašenje odmah prekida članstvo; matična
          konfederacija zatim bira rat ili mirno povlačenje. Nema perioda čekanja: i vraćena republika može
          ponovo proglasiti nezavisnost, osim dok vodi bitku u ratu u kojem učestvuje konfederacija.
        </p>
        <GameButton variant="danger" disabled={busy} onClick={() => setConfirming(true)}>
          Proglasi nezavisnost
        </GameButton>
        {error ? <p className="form-message error">{error}</p> : null}
        <GameModal isOpen={confirming} eyebrow="Potvrda" title="Izlazak iz konfederacije" tone="red" size="wide"
          onClose={busy ? undefined : () => setConfirming(false)}
          footer={(
            <>
              <GameButton variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>Odustani</GameButton>
              <GameButton variant="danger" busy={busy}
                onClick={() => run(() => declareIndependence(simulationId, state.id)).then(() => setConfirming(false))}>
                Potvrdi nezavisnost
              </GameButton>
            </>
          )}>
          <IndependencePreview simulationId={simulationId} stateId={state.id} />
        </GameModal>
      </section>
    );
  }

  if (!state.isConfederation) return null;

  return (
    <>
      <section className="panel-card state-independence-card">
        <h3>Nova republika na federalnoj / članičkoj teritoriji</h3>
        <p className="muted-text">
          Otvori mapu i označi ćelije konfederacije ili članica. Formiranje je administrativno; nacionalnost
          postojećeg stanovništva se ne mijenja.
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
