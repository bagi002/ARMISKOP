import { useEffect } from 'react';
import { OPEN_ITEMS_CHANGED_EVENT, requestOpenDecision } from '../../utils/dispatchUi';
import { describePendingDecision } from '../../utils/governmentCabinetUi';
import { GameButton } from '../ui';

// Zahtjevi republika u Vladi (REQ-SW-1403): jedna kartica koja otvara isti zajednički prozor kao Depeše.
function JointDecisionCard({ decisions, record, canEdit, onAnswered }) {
  const card = describePendingDecision(decisions.reduce((left, right) => (right.expiresTurn < left.expiresTurn ? right : left)), record);
  useEffect(() => {
    if (!onAnswered) return undefined;
    globalThis.addEventListener(OPEN_ITEMS_CHANGED_EVENT, onAnswered);
    return () => globalThis.removeEventListener(OPEN_ITEMS_CHANGED_EVENT, onAnswered);
  }, [onAnswered]);
  return (
    <li className={`gov-decision${card.deadline.urgent ? ' is-urgent' : ''}`} style={{ '--gov-color': card.color }}>
      <div className="gov-decision-head">
        <span className="gov-decision-from">{card.proposer}</span>
        <span className="gov-decision-deadline">{card.deadline.text}</span>
      </div>
      <strong className="gov-decision-title">Zahtjevi republika: {decisions.length}</strong>
      <ul className="gov-decision-members">{decisions.map((decision) => <li key={decision.id}>{decision.summary}</li>)}</ul>
      {canEdit
        ? <div className="gov-decision-buttons"><GameButton variant="primary" onClick={() => requestOpenDecision(decisions[0].id)}>Uporedi i odgovori</GameButton></div>
        : <span className="so-note">Odgovara vlasnik države.</span>}
    </li>
  );
}

export default JointDecisionCard;
