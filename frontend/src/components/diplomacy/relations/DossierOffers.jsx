import { useEffect, useRef } from 'react';
import { resolveOfferActions } from '../../../utils/diplomacyAccessUi';
import { describeOffer } from '../../../utils/diplomacyUi';
import { requestOpenDispatch } from '../../../utils/dispatchUi';
import { treatySymbol } from '../../../utils/komandaSymbols';
import { ACCEPT_LABELS, describeAnswer, describeOfferOutcome, offerTitle, pendingBetween } from '../../../utils/relationsDeskUi';
import { KomandaSymbol } from '../../komanda';
import { GameButton } from '../../ui';
import DossierUnification from './DossierUnification';

function Outcome({ title, lines }) {
  return <div><h4>{title}</h4><ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul></div>;
}

// Ponuda sa posljedicama oba odgovora (REQ-SW-1285). Posljedice vidi onaj ko odgovara; pošiljalac vidi rok i "Povuci".
function DossierOffer({ offer, row, turnNumber, context, isFirst, detailHref }) {
  const { names, cityNames, access, busy, onAnswerOffer } = context;
  const actions = resolveOfferActions(offer, access);
  const outcome = describeOfferOutcome(offer, { change: row.change, turnNumber, treatyCount: row.treaties.length });
  return (
    <section className="ks-offer">
      <div className="ks-offer-head">
        <KomandaSymbol name={treatySymbol(offer.kind)} />
        <h3>{offerTitle(offer)}</h3>
        <p className={actions.accept ? 'ks-tone-warn' : 'ks-tone-quiet'}>{actions.accept ? 'Odgovori' : 'Čeka odgovor'} do poteza {offer.deadlineTurn}</p>
      </div>
      <p>{describeOffer(offer, names, cityNames)}</p>
      {offer.terms?.text ? <blockquote>{offer.terms.text}</blockquote> : null}
      {actions.accept ? (
        <div className="ks-outcomes">
          <Outcome title="Ako prihvatiš" lines={outcome.accept} />
          <Outcome title="Ako odbiješ" lines={outcome.reject} />
        </div>
      ) : <p className="ks-tone-quiet">{names.get(offer.fromStateId)} nudi, odgovara {names.get(offer.toStateId)}.</p>}
      {actions.accept || actions.withdraw || detailHref ? (
        <div className="ks-actions">
          {detailHref ? <GameButton size="small" to={detailHref}>Otvori dosije ponude</GameButton> : null}
          {actions.accept ? <GameButton variant={isFirst ? 'primary' : 'secondary'} disabled={busy} onClick={() => onAnswerOffer(offer, 'accept')}>{ACCEPT_LABELS[offer.kind] ?? 'Prihvati'}</GameButton> : null}
          {actions.reject ? <GameButton disabled={busy} onClick={() => onAnswerOffer(offer, 'reject')}>Odbij</GameButton> : null}
          {actions.withdraw ? <GameButton disabled={busy} onClick={() => onAnswerOffer(offer, 'withdraw')}>Povuci</GameButton> : null}
        </div>
      ) : null}
    </section>
  );
}

// Bez otvorenih pregovora: potvrda upravo datog odgovora i prelaz na sljedeću ponudu, ili mirno stanje. Dugme odgovora je
// nestalo, pa fokus prelazi ovdje i tastatura nastavlja odavde.
function DossierCalm({ answered, next, children }) {
  const ref = useRef(null);
  useEffect(() => {
    if (answered) ref.current?.focus();
  }, [answered]);
  return (
    <section ref={ref} className="ks-offer ks-calm" tabIndex={-1}>
      {answered ? (
        <p className="ks-answer" role="status">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5l5 5L20 6.5" /></svg>{describeAnswer(answered)}
        </p>
      ) : <p>Nema otvorenih pregovora.</p>}
      <div className="ks-actions">
        {answered && next ? <GameButton variant="primary" onClick={next.open}>Sljedeća ponuda: {next.name}</GameButton> : null}
        {children}
      </div>
    </section>
  );
}

// Sve što je otvoreno između dvije države: prvo ponude, pa odluke iz depeša i ujedinjenja.
function DossierOffers({ row, data, context, answered, next, children, offerHref }) {
  const { offers, unifications } = pendingBetween(row.stateId, data);
  const decisions = (data.awaiting?.decisions ?? []).filter((entry) => entry.counterpartId === row.stateId);
  const isCalm = !offers.length && !unifications.length && !decisions.length;
  const incomingFirst = [...offers].sort((a, b) => Number(b.fromStateId === row.stateId) - Number(a.fromStateId === row.stateId));
  return (
    <>
      {isCalm ? <DossierCalm answered={answered} next={next}>{children}</DossierCalm> : null}
      {incomingFirst.map((offer, index) => (
        <DossierOffer key={offer.id} offer={offer} row={row} turnNumber={data.turnNumber} context={context} isFirst={index === 0} detailHref={offerHref?.(offer, 'offer')} />
      ))}
      {decisions.map((entry, index) => (
        <section key={entry.id} className="ks-offer">
          <div className="ks-offer-head"><h3>{entry.summary}</h3><p className="ks-tone-warn">Odgovori do poteza {entry.expiresTurn}</p></div>
          <div className="ks-actions"><GameButton variant={!offers.length && index === 0 ? 'primary' : 'secondary'} onClick={requestOpenDispatch}>Otvori depeše</GameButton></div>
        </section>
      ))}
      {unifications.map((offer, index) => (
        <DossierUnification key={offer.id} offer={offer} access={context.access} busy={context.busy}
          isFirst={!offers.length && index === 0} detailHref={offerHref?.(offer, 'unification')} onAnswer={context.onAnswerUnification} />
      ))}
    </>
  );
}

export { DossierOffer };
export default DossierOffers;
