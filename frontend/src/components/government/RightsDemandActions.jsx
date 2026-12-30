import { useState } from 'react';
import { fetchRightsDemands } from '../../api/simulationGovernmentApi';
import { buildCounterTerms, readCounter } from '../../utils/demandCounterUi';
import { GameButton } from '../ui';
import DemandCounterFields from './DemandCounterFields';
import DemandRuleOffer from './DemandRuleOffer';

// Zahtjev republike (REQ-SW-614): Prihvati, Odbij ili Kontra sa svojim doprinosom i pravima (REQ-SW-1501).
// Važeća prava daje stranica koja ih ima; inače se čitaju tek kad se kontraponuda otvori.
function RightsDemandActions({ decision, simulationId, rights = null, busy, onAnswer, deferButton }) {
  const payload = decision.payload ?? {};
  const requested = payload.contributionPercent ?? null;
  const [counter, setCounter] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const game = simulationId ?? decision.simulationId;
  const offer = counter ? readCounter(counter.terms, counter.draft) : null;
  const accept = () => onAnswer('confirm', requested === null ? {} : { contributionPercent: Number(requested) });
  const open = async () => {
    let known = rights;
    if (!known) {
      setIsLoading(true);
      // Bez važećih prava kontraponuda i dalje radi, samo pokazuje sva polja iz zahtjeva.
      const record = await fetchRightsDemands(game, decision.stateId).catch(() => null);
      known = record?.demands?.find((entry) => Number(entry.decisionId) === Number(decision.id))?.rights ?? null;
      setIsLoading(false);
    }
    setCounter({ terms: buildCounterTerms(payload, known), draft: {} });
  };
  return (
    <div className={`gov-decision-actions${counter ? ' has-fields' : ''}`}>
      {counter ? (
        <DemandCounterFields terms={counter.terms} draft={counter.draft} name={payload.memberName ?? 'republika'} disabled={busy}
          onChange={(patch) => setCounter((current) => ({ ...current, draft: { ...current.draft, ...patch } }))} />
      ) : null}
      {offer?.error ? <p className="form-message error demand-counter-error" role="alert">{offer.error}</p> : null}
      <div className="gov-decision-buttons">
        {counter ? (
          <>
            <GameButton variant="primary" disabled={busy || Boolean(offer.error)} onClick={() => onAnswer('confirm', offer.extras)}>Pošalji kontru</GameButton>
            <GameButton variant="ghost" disabled={busy} onClick={() => setCounter(null)}>Nazad</GameButton>
          </>
        ) : (
          <>
            <GameButton variant="primary" disabled={busy} onClick={accept}>Prihvati</GameButton>
            <GameButton disabled={busy} busy={isLoading} busyLabel="Učitavanje…" onClick={open}>Kontra</GameButton>
          </>
        )}
        <GameButton variant="ghost" disabled={busy} onClick={() => onAnswer('reject')}>Odbij</GameButton>
        {deferButton}
      </div>
      {requested === null ? null : <DemandRuleOffer simulationId={game} stateId={decision.stateId} disabled={busy}
        readAnswers={() => [{ memberId: payload.memberId, requested, answer: counter ? 'counter' : '', percent: counter ? counter.draft.percent ?? counter.terms.initial.percent : null }]} />}
    </div>
  );
}

export default RightsDemandActions;
