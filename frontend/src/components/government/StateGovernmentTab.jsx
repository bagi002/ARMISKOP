import { useCallback, useState } from 'react';
import { useMultiplayer } from '../../context/MultiplayerContext';
import useStateGovernment from '../../hooks/useStateGovernment';
import GovernmentChart from './GovernmentChart';
import MinistryDrawer from './MinistryDrawer';
import PendingDecisionsBar from './PendingDecisionsBar';

// Kartica "Vlada" (REQ-SW-308, REQ-SW-311, REQ-SW-312): simbolican prikaz vlade; detalji u panelu funkcije.
function StateGovernmentTab({ simulationId, stateId }) {
  const { ownsState } = useMultiplayer();
  const government = useStateGovernment(simulationId, stateId);
  const [openPost, setOpenPost] = useState(null);
  const close = useCallback(() => setOpenPost(null), []);
  const { record } = government;

  if (!record) {
    return (
      <section className="panel-card">
        {government.error ? <p className="form-message error">{government.error}</p> : <p className="muted-text">Ucitavanje vlade...</p>}
      </section>
    );
  }
  if (!record.canHaveGovernment) return <section className="panel-card"><p className="muted-text">UN nema vladu.</p></section>;

  return (
    <div className="state-government-tab">
      <PendingDecisionsBar simulationId={simulationId} stateId={stateId} decisions={record.pendingDecisions}
        canEdit={ownsState(Number(stateId))} onAnswered={government.reload} />
      <GovernmentChart record={record} onOpen={setOpenPost} />
      {openPost ? (
        <MinistryDrawer simulationId={simulationId} stateId={stateId} record={record} postKey={openPost}
          canEdit={ownsState(Number(stateId))} government={government} onClose={close} />
      ) : null}
    </div>
  );
}

export default StateGovernmentTab;
