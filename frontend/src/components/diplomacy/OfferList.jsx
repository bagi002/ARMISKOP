import { OFFER_KIND_LABELS, OFFER_STATUS_LABELS, describeOffer } from '../../utils/diplomacyUi';

// Ponude, ultimatumi i pozivi u rat (REQ-SW-371): na cekanju GM bira Prihvati, Odbij ili Povuci.
function OfferList({ offers, names, cityNames = null, canAct, busy, onAnswer, emptyText = 'Nema ponuda na cekanju.' }) {
  if (!offers?.length) return <p className="muted-text">{emptyText}</p>;
  return (
    <ul className="diplomacy-list">
      {offers.map((offer) => {
        const pending = offer.status === 'pending';
        return (
          <li key={offer.id} className={`diplomacy-item kind-${offer.kind}`}>
            <div>
              <strong>{OFFER_KIND_LABELS[offer.kind] ?? offer.kind}</strong>
              <span>{names.get(offer.fromStateId) ?? offer.fromStateId} &rarr; {names.get(offer.toStateId) ?? offer.toStateId}</span>
              <span className="muted-text">{describeOffer(offer, names, cityNames)}</span>
              {offer.terms?.text ? <span className="diplomacy-quote">"{offer.terms.text}"</span> : null}
              <span className="muted-text">
                {pending ? `Rok: potez ${offer.deadlineTurn}` : `${OFFER_STATUS_LABELS[offer.status] ?? offer.status}${offer.resultNote ? ` - ${offer.resultNote}` : ''}`}
              </span>
            </div>
            {pending && canAct ? (
              <div className="diplomacy-item-side">
                <button type="button" className="button" disabled={busy} onClick={() => onAnswer(offer, 'accept')}>Prihvati</button>
                <button type="button" className="button secondary" disabled={busy} onClick={() => onAnswer(offer, 'reject')}>Odbij</button>
                {offer.kind !== 'alliance_call' ? (
                  <button type="button" className="button secondary" disabled={busy} onClick={() => onAnswer(offer, 'withdraw')}>Povuci</button>
                ) : null}
              </div>
            ) : (
              <div className="diplomacy-item-side"><span className="diplomacy-badge">{OFFER_STATUS_LABELS[offer.status]}</span></div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

export default OfferList;
