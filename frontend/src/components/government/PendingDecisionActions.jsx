import { CONTRIBUTION_BASIS_LABEL } from '../../utils/memberRightsUi';
import { useState } from 'react';
import { INDEPENDENCE_VOTE_KIND, JOIN_VOTE_KIND, PASSAGE_TURNS, RIGHTS_ANSWER_KIND, SECESSION_SPLIT_BONUS_PERCENT, SPLIT_PERCENT } from '../../../../shared/confederation/index.js';
import { OFFER_ANSWER_KIND } from '../../../../shared/diplomacy/index.js';
import { MINISTER_RETIRED_KIND } from '../../../../shared/government/ministerRetirementPolicy.js';
import useUiModule from '../../hooks/useUiModule';
import { ministryAppointHref } from '../../utils/governmentDeskUi';
import { GameButton } from '../ui';
import DemandRuleOffer from './DemandRuleOffer';
import RightsProposeActions from './RightsProposeActions';

// Depese koje se samo procitaju (REQ-SW-664, REQ-SW-681). Penzija ministra nudi i imenovanje (REQ-SW-1368).
const READ_ONLY_KINDS = new Set([RIGHTS_ANSWER_KIND, OFFER_ANSWER_KIND]);

function MinisterRetiredActions({ decision, simulationId, postFilled, busy, onAnswer, onNavigate, deferButton }) {
  const defenseDesk = useUiModule('defense');
  const resolvedPostFilled = postFilled ?? Boolean(decision.postFilled);
  const postKey = decision.payload?.post ?? decision.post;
  const appointTo = !resolvedPostFilled
    ? ministryAppointHref(simulationId ?? decision.simulationId, decision.stateId, postKey, { defenseDesk })
    : null;
  if (appointTo) {
    return (
      <div className="gov-decision-actions">
        <div className="gov-decision-buttons">
          <GameButton variant="primary" disabled={busy} to={appointTo} onClick={onNavigate}>Imenuj novog</GameButton>
          <GameButton variant="secondary" disabled={busy} onClick={() => onAnswer('confirm')}>Pročitano</GameButton>
          {deferButton}
        </div>
      </div>
    );
  }
  return (
    <div className="gov-decision-actions">
      <div className="gov-decision-buttons">
        <GameButton variant="primary" disabled={busy} onClick={() => onAnswer('confirm')}>Pročitano</GameButton>
        {deferButton}
      </div>
    </div>
  );
}

function NumberField({ label, min, max, value, busy, onChange }) {
  return (
    <label className="gov-decision-field">
      <span>{label}</span>
      <input type="number" min={min} max={max} placeholder="obavezno" value={value} disabled={busy} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}

function DeferButton({ show, busy, onDefer }) {
  if (!show || typeof onDefer !== 'function') return null;
  return <GameButton variant="ghost" disabled={busy} onClick={onDefer}>Čekaj sljedeći potez</GameButton>;
}

// Nezavisnost republike: rat ili mirno rjesenje (prolaz i raspad jedinica su obavezni).
function IndependenceActions({ busy, onAnswer, deferButton }) {
  const [draft, setDraft] = useState({ passageTurns: '', splitPercent: '' });
  const turns = Number(draft.passageTurns);
  const percent = Number(draft.splitPercent);
  const canPeaceful = draft.passageTurns !== '' && draft.splitPercent !== ''
    && Number.isInteger(turns) && turns >= PASSAGE_TURNS.min && turns <= PASSAGE_TURNS.max
    && Number.isInteger(percent) && percent >= SPLIT_PERCENT.min && percent <= SPLIT_PERCENT.max;
  return (
    <div className="gov-decision-actions has-fields">
      <NumberField label={`Prolaz (poteza, ${PASSAGE_TURNS.min}-${PASSAGE_TURNS.max})`} min={PASSAGE_TURNS.min} max={PASSAGE_TURNS.max}
        value={draft.passageTurns} busy={busy} onChange={(passageTurns) => setDraft((prev) => ({ ...prev, passageTurns }))} />
      <NumberField label={`Raspad jedinica (%, ${SPLIT_PERCENT.min}-${SPLIT_PERCENT.max}; republici ide +${SECESSION_SPLIT_BONUS_PERCENT} p.p.)`} min={SPLIT_PERCENT.min} max={SPLIT_PERCENT.max}
        value={draft.splitPercent} busy={busy} onChange={(splitPercent) => setDraft((prev) => ({ ...prev, splitPercent }))} />
      <div className="gov-decision-buttons">
        <GameButton variant="primary" disabled={busy || !canPeaceful} title={!canPeaceful ? 'Unesi broj poteza prolaza i procenat raspada' : undefined}
          onClick={() => onAnswer('peaceful', { passageTurns: turns, splitPercent: percent })}>Mirno rješenje</GameButton>
        <GameButton variant="danger" disabled={busy} onClick={() => onAnswer('war')}>Objavi rat</GameButton>
        {deferButton}
      </div>
    </div>
  );
}

// Zahtjev republike (REQ-SW-614): Prihvati trazeni doprinos, Kontra sa drugim doprinosom ili Odbij.
function RightsDemandActions({ decision, simulationId, busy, onAnswer, deferButton }) {
  const requested = decision.payload?.contributionPercent ?? null;
  const [counter, setCounter] = useState(null);
  const counterValid = counter !== null && counter !== '' && Number(counter) >= 0 && Number(counter) <= 100;
  const accept = () => onAnswer('confirm', requested === null ? {} : { contributionPercent: Number(requested) });
  return (
    <div className={`gov-decision-actions${counter !== null ? ' has-fields' : ''}`}>
      {counter !== null ? (
        <label className="gov-decision-field">
          <span>Kontra: doprinos ({CONTRIBUTION_BASIS_LABEL})</span>
          <input type="number" min={0} max={100} value={counter} disabled={busy} onChange={(event) => setCounter(event.target.value)} />
        </label>
      ) : null}
      <div className="gov-decision-buttons">
        {counter === null ? (
          <>
            <GameButton variant="primary" disabled={busy} onClick={accept}>Prihvati</GameButton>
            {requested !== null ? <GameButton disabled={busy} onClick={() => setCounter(String(requested))}>Kontra</GameButton> : null}
          </>
        ) : (
          <>
            <GameButton variant="primary" disabled={busy || !counterValid} onClick={() => onAnswer('confirm', { contributionPercent: Number(counter) })}>Pošalji kontru</GameButton>
            <GameButton variant="ghost" disabled={busy} onClick={() => setCounter(null)}>Nazad</GameButton>
          </>
        )}
        <GameButton variant="ghost" disabled={busy} onClick={() => onAnswer('reject')}>Odbij</GameButton>
        {deferButton}
      </div>
      {requested === null ? null : <DemandRuleOffer simulationId={simulationId ?? decision.simulationId} stateId={decision.stateId} disabled={busy}
        readAnswers={() => [{ memberId: decision.payload.memberId, requested, answer: counter === null ? '' : 'counter', percent: counter }]} />}
    </div>
  );
}

// Akcije na jednoj odluci na cekanju (kartica odluke u Vladi i dosije depese, REQ-SW-624, REQ-SW-575).
function PendingDecisionActions({
  decision, busy, canEdit, onAnswer, onDefer = null, showDefer = false, simulationId = null, postFilled = undefined, onNavigate = undefined
}) {
  if (!canEdit) return null;
  const deferButton = <DeferButton show={showDefer} busy={busy} onDefer={onDefer} />;
  if (decision.kind === 'independence_response') return <IndependenceActions busy={busy} onAnswer={onAnswer} deferButton={deferButton} />;
  if (decision.kind === MINISTER_RETIRED_KIND) {
    return (
      <MinisterRetiredActions decision={decision} simulationId={simulationId} postFilled={postFilled}
        busy={busy} onAnswer={onAnswer} onNavigate={onNavigate} deferButton={deferButton} />
    );
  }
  if (READ_ONLY_KINDS.has(decision.kind)) {
    return (
      <div className="gov-decision-actions">
        <div className="gov-decision-buttons">
          <GameButton variant="primary" disabled={busy} onClick={() => onAnswer('confirm')}>Pročitano</GameButton>
          {deferButton}
        </div>
      </div>
    );
  }
  if (decision.kind === 'confederation_rights_demand') {
    return <RightsDemandActions decision={decision} simulationId={simulationId} busy={busy} onAnswer={onAnswer} deferButton={deferButton} />;
  }
  if (decision.kind === 'confederation_rights_propose') {
    return <RightsProposeActions decision={decision} busy={busy} onAnswer={onAnswer} deferButton={deferButton} />;
  }
  // Glas o nezavisnosti clanice (REQ-SW-802): potvrda = mirni razlaz, odbijanje = rat.
  // Veto (REQ-SW-897): jednom u dvije godine obara ishod glasanja koji se navede; tada vazi suprotan odgovor.
  if (decision.kind === INDEPENDENCE_VOTE_KIND) {
    return (
      <div className="gov-decision-actions">
        <div className="gov-decision-buttons">
          <GameButton variant="primary" disabled={busy} onClick={() => onAnswer('confirm')}>Glasaj za mirni razlaz</GameButton>
          <GameButton variant="danger" disabled={busy} onClick={() => onAnswer('reject')}>Glasaj za rat</GameButton>
          <GameButton variant="ghost" disabled={busy} title="Obara mirni razlaz bez obzira na glasanje; važi rat. Jednom u dvije godine."
            onClick={() => onAnswer('veto', { vetoOutcome: 'peaceful' })}>Veto na mirni razlaz</GameButton>
          <GameButton variant="ghost" disabled={busy} title="Obara rat bez obzira na glasanje; važi mirni razlaz. Jednom u dvije godine."
            onClick={() => onAnswer('veto', { vetoOutcome: 'war' })}>Veto na rat</GameButton>
        </div>
      </div>
    );
  }
  const isVote = decision.kind === JOIN_VOTE_KIND;
  return (
    <div className="gov-decision-actions">
      <div className="gov-decision-buttons">
        <GameButton variant="primary" disabled={busy} onClick={() => onAnswer('confirm')}>{isVote ? 'Glasaj za' : 'Prihvati'}</GameButton>
        <GameButton variant="ghost" disabled={busy} onClick={() => onAnswer('reject')}>{isVote ? 'Glasaj protiv' : 'Odbij'}</GameButton>
        {isVote ? (
          <GameButton variant="ghost" disabled={busy} title="Obara prijem bez obzira na glasanje. Jednom u dvije godine."
            onClick={() => onAnswer('veto')}>Veto</GameButton>
        ) : deferButton}
      </div>
    </div>
  );
}

export default PendingDecisionActions;
