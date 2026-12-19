import { OFFER_STATUS_LABELS } from '../../utils/diplomacyUi';
import { resolveOfferTone, resolveUnificationActions } from '../../utils/diplomacyAccessUi';
import { Chip, GameButton, useConfirm } from '../ui';

// Ponude ujedinjenja (REQ-SW-643): pripajana drzava prihvata, domacin povlaci.
function UnificationOfferList({ offers, access, busy, selectedId = null, onAnswer }) {
  const confirm = useConfirm();
  if (!offers?.length) return <p className="ui-muted">Nema ponuda ujedinjenja.</p>;
  const accept = async (offer) => {
    const confirmed = await confirm({
      title: 'Ujedinjenje je trajno',
      message: `${offer.absorbedName} prestaje da postoji, a teritorija, gradovi, vojska, novac i obaveze prelaze drzavi ${offer.hostName}. Ovo se ne moze opozvati.`,
      confirmLabel: 'Ujedini',
      tone: 'red'
    });
    if (confirmed) onAnswer(offer, 'accept');
  };
  return (
    <ul className="diplomacy-list">
      {offers.map((offer) => {
        const actions = resolveUnificationActions(offer, access);
        const selected = selectedId !== null && String(offer.id) === selectedId;
        return (
          <li key={offer.id} tabIndex={selected ? -1 : undefined} data-current-offer={selected ? '' : undefined} className="diplomacy-item kind-unification">
            <div>
              <strong>Ujedinjenje</strong>
              <span>{offer.absorbedName} &rarr; {offer.hostName}</span>
              <span className="ui-muted">Domacin je {offer.hostName}: zadrzava ime, vladu i igraca.</span>
              <span className="ui-muted">{offer.status === 'pending' ? `Rok: potez ${offer.deadlineTurn}` : offer.resultNote ?? ''}</span>
            </div>
            <div className="diplomacy-item-side">
              <Chip tone={resolveOfferTone(offer.status)}>{OFFER_STATUS_LABELS[offer.status] ?? offer.status}</Chip>
              {actions.accept ? <GameButton size="small" variant="primary" disabled={busy} onClick={() => accept(offer)}>Prihvati</GameButton> : null}
              {actions.reject ? <GameButton size="small" disabled={busy} onClick={() => onAnswer(offer, 'reject')}>Odbij</GameButton> : null}
              {actions.withdraw ? <GameButton size="small" variant="ghost" disabled={busy} onClick={() => onAnswer(offer, 'withdraw')}>Povuci</GameButton> : null}
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export default UnificationOfferList;
