import { OFFER_STATUS_LABELS, describeOffer } from '../../../utils/diplomacyUi';
import { offerTitle } from '../../../utils/relationsDeskUi';

// Završeni predmet ostaje čitljiv: strane, uslovi, status i ishod, bez radnji odgovora.
function DossierClosedOffer({ offer, names, cityNames }) {
  const unification = offer.hostStateId != null;
  const title = unification ? 'Ujedinjenje' : offerTitle(offer);
  const from = unification ? offer.hostName : (names.get(offer.fromStateId) ?? offer.fromStateId);
  const to = unification ? offer.absorbedName : (names.get(offer.toStateId) ?? offer.toStateId);
  return (
    <section className="ks-offer">
      <div className="ks-offer-head">
        <h3>{title}</h3>
        <p className="ks-tone-quiet">{OFFER_STATUS_LABELS[offer.status] ?? offer.status}</p>
      </div>
      <p>{from} → {to}</p>
      {unification ? <p>{offer.hostName} je bio domaćin. {offer.absorbedName} je bio predmet pripajanja.</p> : <p>{describeOffer(offer, names, cityNames)}</p>}
      {offer.terms?.text ? <blockquote>{offer.terms.text}</blockquote> : null}
      <p className="ks-tone-quiet">{offer.resultNote ?? 'Predmet je završen i više ne čeka odgovor.'}</p>
    </section>
  );
}

export default DossierClosedOffer;
