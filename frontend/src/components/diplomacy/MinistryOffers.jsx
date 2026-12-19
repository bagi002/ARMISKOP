import { useEffect, useRef } from 'react';
import { announceOpenItemsChanged } from '../../utils/dispatchUi';
import { EmptyState, GamePanel } from '../ui';
import OfferList from './OfferList';
import UnificationOfferList from './UnificationOfferList';

function MinistryOffers({ simulationId, record, params, names, access, diplomacy }) {
  const group = useRef(null);
  const offerId = params.get('offer');
  const unificationId = params.get('unification');
  const selectedOffer = offerId && record.offers?.some((offer) => String(offer.id) === offerId);
  const selectedUnification = unificationId && record.unifications?.some((offer) => String(offer.id) === unificationId);
  const target = selectedOffer ? `offer-${offerId}` : selectedUnification ? `unification-${unificationId}` : null;

  useEffect(() => {
    if (target) group.current?.querySelector('[data-current-offer]')?.focus();
  }, [target]);

  const answer = async (callback, offer, action) => {
    if (await callback(simulationId, offer, action)) announceOpenItemsChanged(simulationId);
  };

  return (
    <div ref={group} className="sc-stack">
      {(offerId || unificationId) && !target ? <EmptyState title="Ponuda više nije na čekanju" /> : null}
      <GamePanel title="Prijedlozi i odgovori" chamfered={false}>
        <OfferList offers={record.offers} names={names} access={access} busy={diplomacy.busy}
          selectedId={offerId} onAnswer={(offer, action) => answer(diplomacy.answerOffer, offer, action)} />
      </GamePanel>
      {record.unifications?.length ? (
        <GamePanel title="Ponude ujedinjenja" chamfered={false}>
          <UnificationOfferList offers={record.unifications} access={access} busy={diplomacy.busy}
            selectedId={unificationId} onAnswer={(offer, action) => answer(diplomacy.answerUnification, offer, action)} />
        </GamePanel>
      ) : null}
    </div>
  );
}

export default MinistryOffers;
