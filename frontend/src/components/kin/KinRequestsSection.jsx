import { useState } from 'react';
import { Link } from 'react-router-dom';
import { formatEur } from '../../utils/cityEconomyUi';
import { KIN_REQUEST_ACTIONS } from '../../utils/kinRequestUi';
import KinRequestAction from './KinRequestAction';
import KinRequestHistory from './KinRequestHistory';

// Zahtjevi stvorenim drzavama (REQ-SW-912..914, Issue #397): izbor drzave, pa unutrasnja i spoljna politika.
function KinRequestsSection({ simulationId, record, busy, onRequest }) {
  const requests = record.requests ?? { movements: [], thirdStates: [], history: [] };
  const [movementId, setMovementId] = useState(null);
  const option = requests.movements.find((entry) => entry.movementStateId === movementId) ?? requests.movements[0] ?? null;

  const actions = option ? (
            <>
              <p className="ui-muted">
                <Link to={`/simulations/${simulationId}/states/${option.movementStateId}`}>{option.name}</Link>
                {` · civilne kase ${formatEur(option.civilBalance)}`}
              </p>
              <div className="kin-requests">
                {KIN_REQUEST_ACTIONS.map((action) => (
                  <KinRequestAction key={action.kind} action={action} option={option} thirdStates={requests.thirdStates}
                    busy={busy} onRequest={onRequest} />
                ))}
              </div>
            </>
  ) : null;

  return (
    <div className="kin-section">
      <p className="ui-muted">
        Države koje je tvoja država stvorila možeš u bilo kom potezu zamoliti da nešto urade. Nisu marionete: odlučuju po
        odnosu sa tobom, zavisnosti (vlada u egzilu zavisi više), cijeni zahtjeva, izgledima i tome koliko ih često tražiš.
        Odbijanje kvari odnos, a ishod ide u istoriju odnosa i hroniku.
      </p>
      {requests.movements.length === 0 ? (
        <p className="ui-muted">Nemaš stvorenu državu kojom upravlja njena vlada. Osnuj vladu u egzilu ili podrži ustanak.</p>
      ) : (
        <>
          <div className="uprising-targets" role="radiogroup" aria-label="Stvorena država">
            {requests.movements.map((entry) => (
              <button key={entry.movementStateId} type="button" role="radio" aria-checked={entry.movementStateId === option?.movementStateId}
                className={`uprising-target ${entry.movementStateId === option?.movementStateId ? 'selected' : ''}`}
                disabled={busy} onClick={() => setMovementId(entry.movementStateId)}>
                <strong>{entry.name}</strong>
                <span>{entry.isExile ? 'vlada u egzilu' : 'drži teritoriju'} · odnos {entry.relation}</span>
                <span>{entry.recentRequests ? `${entry.recentRequests} skorih zahtjeva` : 'bez skorih zahtjeva'}</span>
              </button>
            ))}
          </div>
          {actions}
        </>
      )}
      <KinRequestHistory history={requests.history} />
    </div>
  );
}

export default KinRequestsSection;
