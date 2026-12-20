import { useSearchParams } from 'react-router-dom';
import PeaceClauseList from './PeaceClauseList';
import { Chip, EmptyState, ErrorState, GameButton, GamePanel } from './ui';
import {
  buildRoundSteps, describeRoundDeadline, describeRoundTerms, describeRoundWaiting, negotiationStatusLabel, negotiationTone, sortNegotiations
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
function NegotiationCard({ negotiation, participantName, participants, players, isBusy, onAction, onCounter, desk = false }) {
  const steps = buildRoundSteps(negotiation, participantName);
  const round = currentRound(negotiation);
  const terms = negotiation.status === 'open' && round ? (
    <div className={desk ? 'ks-negotiation-terms' : undefined}>
      {desk ? <p className="ks-negotiation-summary">{describeRoundTerms(round.body, participantName)}</p> : null}
      <WaitingNote round={round} players={players} />
      <NegotiationActions negotiation={negotiation} isBusy={isBusy} onAction={onAction} onCounter={onCounter} />
      <PeaceClauseList clauses={round.body.clauses ?? []} participants={participants} />
    </div>
  ) : null;
  return (
    <GamePanel className={`peace-negotiation status-${negotiation.status}`}
      eyebrow={negotiation.actions?.awaitingMe && negotiation.status === 'open' ? 'Čeka tvoj odgovor' : 'Pregovor'}
      title={(desk && round?.body?.name) || `Pregovor #${negotiation.id}`}
    >
      <div className="peace-negotiation-head">
        <Chip tone={negotiationTone(negotiation.status)}>{negotiationStatusLabel(negotiation.status)}</Chip>
        {negotiation.status === 'open' && round ? <Chip tone="neutral">{describeRoundDeadline(round)}</Chip> : null}
      </div>
      {desk ? terms : null}
      {desk ? <h4 className="ks-negotiation-history">Tok pregovora</h4> : null}
      <ol className="peace-negotiation-steps">
        {steps.map((step) => (
          <li key={step.key} className={`peace-negotiation-step status-${step.status}${step.isCurrent ? ' is-current' : ''}`}>
            <span className="peace-negotiation-step-title">{step.title}</span>
            <span className="peace-negotiation-step-name">„{step.name}“ · {step.terms}</span>
            <span className="peace-negotiation-step-status">{step.statusLabel}{step.note ? ` · ${step.note}` : ''}</span>
          </li>
        ))}
      </ol>
      {desk ? null : terms}
      {negotiation.status !== 'open' && negotiation.resultMessage ? <p className="so-note">{negotiation.resultMessage}</p> : null}
    </GamePanel>
  );
}

// Tab "Pregovori" na stranici rata (REQ-SW-609): ponuda -> prihvati / odbij / kontra -> ... -> zatvaranje.
function PeaceNegotiationPanel({ negotiations, error, participants, players, busyId, onAction, onCounter, onRetry, desk = false }) {
  const [params, setParams] = useSearchParams();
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
  const sorted = sortNegotiations(negotiations).sort((left, right) => Number(Boolean(right.actions?.awaitingMe)) - Number(Boolean(left.actions?.awaitingMe)));
  const requested = params.get('negotiation');
  const selected = sorted.find(({ id }) => String(id) === requested) ?? sorted[0];
  const archive = selected.status !== 'open';
  const entries = sorted.filter(({ status }) => (status !== 'open') === archive);
  const open = (entry) => {
    if (!entry) return;
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.set('negotiation', entry.id);
      return next;
    }, { replace: true });
  };

  const renderCard = (negotiation) => (
    <NegotiationCard key={negotiation.id} negotiation={negotiation} participantName={participantName} participants={participants}
      players={players} isBusy={busyId === negotiation.id} onAction={onAction} onCounter={onCounter} desk={desk} />
  );

  if (!desk) return <div className="peace-negotiation-list">{sortNegotiations(negotiations).map(renderCard)}</div>;
  return (
    <div className="ks-negotiation-work">
      <div className="ks-negotiation-register">
        <div className="ks-war-selection-actions" role="group" aria-label="Stanje pregovora">
          <GameButton size="small" aria-pressed={!archive} disabled={!sorted.some(({ status }) => status === 'open')}
            onClick={() => open(sorted.find(({ status }) => status === 'open'))}>U toku</GameButton>
          <GameButton size="small" aria-pressed={archive} disabled={!sorted.some(({ status }) => status !== 'open')}
            onClick={() => open(sorted.find(({ status }) => status !== 'open'))}>Završeni</GameButton>
        </div>
        <ul className="ks-war-rows">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button type="button" className="ks-war-row" aria-pressed={entry.id === selected.id} onClick={() => open(entry)}>
                <strong>{currentRound(entry)?.body?.name ?? `Pregovor ${entry.id}`}</strong>
                <span>{entry.actions?.awaitingMe ? 'Čeka tvoj odgovor' : negotiationStatusLabel(entry.status)}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <div className="ks-negotiation-detail">
        {requested && String(selected.id) !== requested ? <p role="status">Traženi pregovor više nije dostupan.</p> : null}
        {renderCard(selected)}
      </div>
    </div>
  );
}

export default PeaceNegotiationPanel;
