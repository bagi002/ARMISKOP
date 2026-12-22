import { useEffect, useState } from 'react';
import { MINISTER_RETIRED_KIND } from '../../../../shared/government/ministerRetirementPolicy.js';
import { answerPendingDecision, deferPendingDecision } from '../../api/simulationGovernmentApi';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { describePendingDecision } from '../../utils/governmentCabinetUi';
import { resolveDossierKey } from '../../utils/dispatchUi';
import { buildDecisionOutcomes } from '../../utils/pendingDecisionOutcomesUi';
import { GameModal } from '../ui';
import DecisionOutcomesPanel from './DecisionOutcomesPanel';
import PendingDecisionActions from './PendingDecisionActions';
import RightsAnswerDetail from './RightsAnswerDetail';

// Jedna odluka na cekanju kao dosije (REQ-SW-575): Enter potvrdjuje, Esc zatvara, isti odgovori kao na traci vlade.
function DecisionDossier({ simulationId, decision, position, total, onResolved, onClose, onNavigate = onClose }) {
  const multiplayer = useMultiplayer();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const card = describePendingDecision(decision, { turnNumber: multiplayer.status?.turnNumber ?? 0 });
  const outcomes = card.answerDetail?.granted ? null : buildDecisionOutcomes(decision);
  const stateName = decision.stateName ?? `Država #${decision.stateId}`;
  const needsAppointment = decision.kind === MINISTER_RETIRED_KIND && !decision.postFilled;

  const run = async (action) => {
    setBusy(true);
    setError('');
    try {
      await action();
      onResolved(decision.id);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy(false);
    }
  };
  const answer = (kind, extras = {}) => run(() => answerPendingDecision(simulationId, decision.stateId, decision.id, kind, extras));
  const defer = () => run(() => deferPendingDecision(simulationId, decision.stateId, decision.id));

  useEffect(() => {
    const onKey = (event) => {
      if (resolveDossierKey({ key: event.key, targetTag: event.target?.tagName, busy, decision }) !== 'confirm') return;
      event.preventDefault();
      answer('confirm');
    };
    globalThis.addEventListener('keydown', onKey);
    return () => globalThis.removeEventListener('keydown', onKey);
  });

  return (
    <GameModal
      isOpen
      className={outcomes ? 'ks-decision-modal' : ''}
      eyebrow={`Depeša · ${stateName}${total > 1 ? ` · ${position}/${total}` : ''}`}
      title={card.title}
      onClose={busy ? undefined : onClose}
      footer={<span className="ui-mono-note">{needsAppointment ? 'Esc zatvori' : 'Enter potvrdi · Esc zatvori'}</span>}
    >
      <dl className="dispatch-dossier-meta">
        <div><dt>Država</dt><dd>{stateName}</dd></div>
        <div><dt>Predlaže</dt><dd>{card.proposer}</dd></div>
        <div><dt>Rok</dt><dd>{card.deadline.text}</dd></div>
      </dl>
      {card.option ? <p className="dispatch-dossier-option">Opcija mandata: {card.option}</p> : null}
      {card.answerDetail?.granted
        ? <RightsAnswerDetail detail={card.answerDetail} note={card.answerNote} />
        : outcomes ? <DecisionOutcomesPanel outcomes={outcomes} />
          : <p className="dispatch-dossier-consequence">{card.consequence}</p>}
      <PendingDecisionActions decision={decision} simulationId={simulationId} busy={busy} canEdit showDefer
        onAnswer={answer} onDefer={defer} onNavigate={onNavigate} />
      {error ? <p className="so-note is-error" role="alert">{error}</p> : null}
    </GameModal>
  );
}

export default DecisionDossier;
