import PeaceClauseList from './PeaceClauseList';
import { Chip, EmptyState, ErrorState, GameButton, GamePanel } from './ui';
import {
  buildRoundSteps, describeRoundWaiting, negotiationStatusLabel, negotiationTone, sortNegotiations
} from '../utils/peaceNegotiationUi';
import { MAX_PEACE_ROUNDS, currentRound } from '../../../shared/peace/negotiationPolicy.js';

// Ko jos odgovara na tekucu rundu.
function WaitingNote({ round, players }) {
  const waiting = describeRoundWaiting(round, players);
  if (!waiting.players.length && !waiting.aiStates.length) return null;
  return (
    <p className="peace-negotiation-waiting so-note">
      Ceka odgovor: {[...waiting.players, ...waiting.aiStates.map((name) => `${name} (odgovara na kraju poteza)`)].join(', ')}
    </p>
  );
}

function NegotiationActions({ negotiation, isBusy, onAction, onCounter }) {
  const { actions } = negotiation;
  if (!actions?.canAccept && !actions?.canWithdraw) return null;
  return (
    <div className="peace-negotiation-actions">
      {actions.canAccept ? <GameButton variant="primary" disabled={isBusy} onClick={() => onAction(negotiation.id, 'accept')}>Prihvati</GameButton> : null}
      {actions.canCounter ? <GameButton disabled={isBusy} onClick={() => onCounter(negotiation)}>Kontra-ponuda</GameButton> : null}
      {actions.canReject ? <GameButton variant="danger" disabled={isBusy} onClick={() => onAction(negotiation.id, 'reject')}>Odbij</GameButton> : null}
      {actions.canWithdraw ? <GameButton variant="ghost" disabled={isBusy} onClick={() => onAction(negotiation.id, 'withdraw')}>Povuci ponudu</GameButton> : null}
      {actions.canAccept && !actions.canCounter ? <span className="ui-muted">Posljednja runda ({MAX_PEACE_ROUNDS}): samo prihvati ili odbij.</span> : null}
    </div>
  );
}

// Jedan pregovor kao kartica odluke (REQ-SW-609, REQ-SW-629): Prihvati / Odbij / Kontra kao u Vladi.
function NegotiationCard({ negotiation, participantName, participants, players, isBusy, onAction, onCounter }) {
  const steps = buildRoundSteps(negotiation, participantName);
  const round = currentRound(negotiation);
  return (
    <GamePanel chamfered={false} className={`peace-negotiation status-${negotiation.status}`}
      eyebrow={negotiation.actions?.awaitingMe ? 'Ceka tvoj odgovor' : 'Pregovor'}
      title={`Pregovor #${negotiation.id}`}
    >
      <div className="peace-negotiation-head">
        <Chip tone={negotiationTone(negotiation.status)}>{negotiationStatusLabel(negotiation.status)}</Chip>
      </div>
      <ol className="peace-negotiation-steps">
        {steps.map((step) => (
          <li key={step.key} className={`peace-negotiation-step status-${step.status}${step.isCurrent ? ' is-current' : ''}`}>
            <span className="peace-negotiation-step-title">{step.title}</span>
            <span className="peace-negotiation-step-name">„{step.name}“ · {step.terms}</span>
            <span className="peace-negotiation-step-status">{step.statusLabel}{step.note ? ` · ${step.note}` : ''}</span>
          </li>
        ))}
      </ol>
      {negotiation.status === 'open' && round ? (
        <>
          <PeaceClauseList clauses={round.body.clauses ?? []} participants={participants} />
          <WaitingNote round={round} players={players} />
          <NegotiationActions negotiation={negotiation} isBusy={isBusy} onAction={onAction} onCounter={onCounter} />
        </>
      ) : null}
      {negotiation.status !== 'open' && negotiation.resultMessage ? <p className="so-note">{negotiation.resultMessage}</p> : null}
    </GamePanel>
  );
}

// Tab "Pregovori" na stranici rata (REQ-SW-609): ponuda -> prihvati / odbij / kontra -> ... -> zatvaranje.
function PeaceNegotiationPanel({ negotiations, error, participants, players, busyId, onAction, onCounter }) {
  const names = new Map(participants.map((participant) => [Number(participant.id), participant.stateName]));
  const participantName = (id) => names.get(Number(id)) ?? `#${id}`;
  if (error) return <ErrorState message={error} />;
  if (!negotiations.length) {
    return (
      <EmptyState
        title="Nema pregovora o miru"
        message="Ponudu otvara dugme za mirovni sporazum; druga strana je prihvata, odbija ili salje kontra-ponudu."
      />
    );
  }
  return (
    <div className="peace-negotiation-list">
      {sortNegotiations(negotiations).map((negotiation) => (
        <NegotiationCard key={negotiation.id} negotiation={negotiation} participantName={participantName} participants={participants}
          players={players} isBusy={busyId === negotiation.id} onAction={onAction} onCounter={onCounter} />
      ))}
    </div>
  );
}

export default PeaceNegotiationPanel;
