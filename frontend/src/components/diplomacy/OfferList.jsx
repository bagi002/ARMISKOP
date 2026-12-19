import { OFFER_KIND_LABELS, OFFER_STATUS_LABELS, describeOffer } from '../../utils/diplomacyUi';
import { resolveOfferActions, resolveOfferTone } from '../../utils/diplomacyAccessUi';
import { useUiStyle } from '../../context/UiStyleContext';
import { Chip, GameButton } from '../ui';

// Ponude, ultimatumi i pozivi u rat kao depese (REQ-SW-371, REQ-SW-576): primalac bira Prihvati ili Odbij,
// posiljalac Povuci; GM moze sve. Status je cip (ceka / prihvacena / odbijena).
function OfferList({ offers, names, cityNames = null, access, busy, selectedId = null, onAnswer, emptyText = 'Nema ponuda na čekanju.' }) {
  // U Komandnom stolu je na jednoj ploči samo jedna glavna radnja (REQ-SW-1284).
  const desk = useUiStyle() === 'komanda';
  if (!offers?.length) return <p className="ui-muted">{emptyText}</p>;
  return (
    <ul className="diplomacy-list">
      {offers.map((offer, index) => {
        const actions = resolveOfferActions(offer, access);
        const pending = offer.status === 'pending';
        const selected = selectedId !== null && String(offer.id) === selectedId;
        return (
          <li key={offer.id} tabIndex={selected ? -1 : undefined} data-current-offer={selected ? '' : undefined} className={`diplomacy-item kind-${offer.kind}`}>
            <div>
              <strong>{OFFER_KIND_LABELS[offer.kind] ?? offer.kind}</strong>
              <span>{names.get(offer.fromStateId) ?? offer.fromStateId} &rarr; {names.get(offer.toStateId) ?? offer.toStateId}</span>
              <span className="ui-muted">{describeOffer(offer, names, cityNames)}</span>
              {offer.terms?.text ? <span className="diplomacy-quote">"{offer.terms.text}"</span> : null}
              <span className="ui-muted">
                {pending ? `Rok: potez ${offer.deadlineTurn}` : offer.resultNote ?? ''}
              </span>
            </div>
            <div className="diplomacy-item-side">
              <Chip tone={resolveOfferTone(offer.status)}>{OFFER_STATUS_LABELS[offer.status] ?? offer.status}</Chip>
              {actions.accept ? <GameButton size="small" variant={desk && index ? 'secondary' : 'primary'} disabled={busy} onClick={() => onAnswer(offer, 'accept')}>Prihvati</GameButton> : null}
              {actions.reject ? <GameButton size="small" disabled={busy} onClick={() => onAnswer(offer, 'reject')}>Odbij</GameButton> : null}
              {actions.withdraw ? <GameButton size="small" variant="ghost" disabled={busy} onClick={() => onAnswer(offer, 'withdraw')}>Povuci</GameButton> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default OfferList;
