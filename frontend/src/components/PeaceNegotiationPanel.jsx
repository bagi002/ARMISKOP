import PeaceClauseList from './PeaceClauseList';
import { Chip, EmptyState, ErrorState, GameButton, GamePanel } from './ui';
import {
  buildRoundSteps, describeRoundDeadline, describeRoundWaiting, negotiationStatusLabel, negotiationTone, sortNegotiations
} from '../utils/peaceNegotiationUi';
import { MAX_PEACE_ROUNDS, currentRound } from '../../../shared/peace/negotiationPolicy.js';

// Ko još odgovara na tekuću rundu.
function WaitingNote({ round, players }) {
  const waiting = describeRoundWaiting(round, players);
  if (!waiting.players.length && !waiting.aiStates.length) return null;
  return (
    <p className="peace-negotiation-waiting so-note">
      Čeka odgovor: {[...waiting.players, ...waiting.aiStates.map((name) => `${name} (odgovara na kraju poteza)`)].join(', ')}
    </p>
  );
}

function NegotiationActions({ negotiation, isBusy, onAction, onCounter }) {
  const { actions } = negotiation;
  if (!actions?.canAccept && !actions?.canWithdraw) return null;
  return (
    <div className="peace-negotiation-actions">
      {actions.canAccept ? <GameButton variant="primary" busy={isBusy} busyLabel="Slanje…" onClick={() => onAction(negotiation.id, 'accept')}>Prihvati</GameButton> : null}
      {actions.canCounter ? <GameButton busy={isBusy} onClick={() => onCounter(negotiation)}>Kontra-ponuda</GameButton> : null}
      {actions.canReject ? <GameButton variant="danger" busy={isBusy} onClick={() => onAction(negotiation.id, 'reject')}>Odbij</GameButton> : null}
      {actions.canWithdraw ? <GameButton variant="ghost" busy={isBusy} busyLabel="Povlačenje…" onClick={() => onAction(negotiation.id, 'withdraw')}>Povuci ponudu</GameButton> : null}
      {actions.canAccept && !actions.canCounter ? <span className="ui-muted">Posljednja runda ({MAX_PEACE_ROUNDS}): samo prihvati ili odbij.</span> : null}
    </div>
  );
}

// Jedan pregovor kao kartica odluke (REQ-SW-609, REQ-SW-629, REQ-SW-958): Prihvati / Odbij / Kontra kao u Vladi;
// status i rok (runda N od najviše MAX_PEACE_ROUNDS) su tekst uz boju.
function NegotiationCard({ negotiation, participantName, participants, players, isBusy, onAction, onCounter }) {
  const steps = buildRoundSteps(negotiation, participantName);
  const round = currentRound(negotiation);
  return (
    <GamePanel className={`peace-negotiation status-${negotiation.status}`}
      eyebrow={negotiation.actions?.awaitingMe && negotiation.status === 'open' ? 'Čeka tvoj odgovor' : 'Pregovor'}
      title={`Pregovor #${negotiation.id}`}
    >
      <div className="peace-negotiation-head">
        <Chip tone={negotiationTone(negotiation.status)}>{negotiationStatusLabel(negotiation.status)}</Chip>
        {negotiation.status === 'open' && round ? <Chip tone="neutral">{describeRoundDeadline(round)}</Chip> : null}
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
function PeaceNegotiationPanel({ negotiations, error, participants, players, busyId, onAction, onCounter, onRetry }) {
  const names = new Map(participants.map((participant) => [Number(participant.id), participant.stateName]));
  const participantName = (id) => names.get(Number(id)) ?? `#${id}`;
  if (error) return <ErrorState title="Pregovori nisu dostupni" message={error} onRetry={onRetry} />;
  if (!negotiations.length) {
    return (
      <EmptyState
        title="Nema pregovora o miru"
        message="Ponudu otvara dugme „Ponudi mir“ u zaglavlju rata; druga strana je prihvata, odbija ili šalje kontra-ponudu."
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
