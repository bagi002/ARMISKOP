import { useState } from 'react';
import { groupJointDecisions } from '../../../../shared/government/jointDecisions.js';
import { answerPendingDecision } from '../../api/simulationGovernmentApi';
import { announceOpenItemsChanged } from '../../utils/dispatchUi';
import { describePendingDecision } from '../../utils/governmentCabinetUi';
import { isMinisterPostFilled } from '../../utils/governmentDeskUi';
import { GamePanel } from '../ui';
import JointDecisionCard from './JointDecisionCard';
import PendingDecisionActions from './PendingDecisionActions';
import RightsAnswerDetail from './RightsAnswerDetail';

function DecisionCard({ decision, simulationId, record, busy, canEdit, onAnswer }) {
  const card = describePendingDecision(decision, record);
  const postFilled = isMinisterPostFilled(decision, record);
  return (
    <li className={`gov-decision${card.deadline.urgent ? ' is-urgent' : ''}`} style={{ '--gov-color': card.color }}>
      <div className="gov-decision-head">
        <span className="gov-decision-from">{card.proposer}</span>
        <span className="gov-decision-deadline">{card.deadline.text}</span>
      </div>
      <strong className="gov-decision-title">{card.title}</strong>
      {card.option ? <span className="gov-decision-option">Opcija mandata: {card.option}</span> : null}
      {card.answerDetail?.granted ? <RightsAnswerDetail detail={card.answerDetail} note={card.answerNote} /> : <p className="gov-decision-consequence">{card.consequence}</p>}
      {canEdit
        ? <PendingDecisionActions decision={decision} simulationId={simulationId} postFilled={postFilled} busy={busy} canEdit onAnswer={onAnswer} />
        : <span className="so-note">Odgovara vlasnik države.</span>}
    </li>
  );
}

// Odluke koje cekaju premijera (REQ-SW-624; ranije REQ-SW-378, REQ-SW-380, REQ-SW-524): kartice sa predlagacem,
// posljedicom i rokom; Prihvati / Odbij / Kontra su na kartici, bez odlaska na drugi ekran.
function PendingDecisionsBar({ simulationId, stateId, record, canEdit, onAnswered }) {
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');
  const groups = groupJointDecisions(record?.pendingDecisions);

  const answer = async (decision, kind, extras = {}) => {
    setBusyId(decision.id);
    try {
      await answerPendingDecision(simulationId, stateId, decision.id, kind, extras);
      setError('');
      announceOpenItemsChanged(simulationId);
      onAnswered?.();
    } catch (answerError) {
      setError(answerError.message);
    } finally {
      setBusyId(null);
    }
  };

  if (!groups.length) {
    return (
      <div className="so-calm gov-decisions-calm">
        <span className="so-calm-mark" aria-hidden="true">✓</span>
        <p>Nijedna odluka ne čeka premijera. Ministri sa mandatom rade sami; odluke koje traže potvrdu stižu ovdje.</p>
      </div>
    );
  }
  return (
    <GamePanel className="gov-decisions" eyebrow={`Čeka tebe · ${groups.length}`} title="Odluke koje čekaju premijera" accent="red" chamfered={false}>
      <ul className="gov-decision-list">
        {groups.map((group) => (group.length > 1 ? (
          <JointDecisionCard key={group[0].id} decisions={group} record={record} canEdit={canEdit} onAnswered={onAnswered} />
        ) : group.map((decision) => (
          <DecisionCard key={decision.id} decision={decision} simulationId={simulationId} record={record} busy={busyId !== null} canEdit={canEdit}
            onAnswer={(kind, extras) => answer(decision, kind, extras)} />
        ))))}
      </ul>
      {error ? <p className="so-note is-error" role="alert">{error}</p> : null}
    </GamePanel>
  );
}

export default PendingDecisionsBar;
