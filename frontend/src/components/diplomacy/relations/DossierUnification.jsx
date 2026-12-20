import { resolveUnificationActions } from '../../../utils/diplomacyAccessUi';
import { OFFER_STATUS_LABELS } from '../../../utils/diplomacyUi';
import { describeUnificationOutcome } from '../../../utils/relationsDeskUi';
import { GameButton, useConfirm } from '../../ui';

function Outcome({ title, lines }) {
  return <div><h4>{title}</h4><ul>{lines.map((line) => <li key={line}>{line}</li>)}</ul></div>;
}

// Dosije ujedinjenja: iste strane, rok, posljedice i potvrda u pošti, Pregovorima i registru (REQ-SW-1291).
function DossierUnification({ offer, access, busy, isFirst = true, onAnswer, detailHref }) {
  const confirm = useConfirm();
  const actions = resolveUnificationActions(offer, access);
  const pending = offer.status === 'pending';
  const outcome = describeUnificationOutcome(offer);
  const accept = async () => {
    const confirmed = await confirm({
      title: 'Ujedinjenje je trajno',
      message: outcome.accept.join(' '),
      confirmLabel: 'Ujedini',
      tone: 'red'
    });
    if (confirmed) onAnswer(offer, 'accept');
  };
  return (
    <section className="ks-offer">
      <div className="ks-offer-head">
        <h3>Ujedinjenje</h3>
        <p className={actions.accept ? 'ks-tone-warn' : 'ks-tone-quiet'}>
          {pending ? `${actions.accept ? 'Odgovori' : 'Čeka odgovor'} do poteza ${offer.deadlineTurn}` : (OFFER_STATUS_LABELS[offer.status] ?? offer.status)}
        </p>
      </div>
      <p>{offer.absorbedName} → {offer.hostName}</p>
      <p>Domaćin je {offer.hostName}: zadržava ime, vladu i igrača.</p>
      {pending && actions.accept ? (
        <div className="ks-outcomes">
          <Outcome title="Ako prihvatiš" lines={outcome.accept} />
          <Outcome title="Ako odbiješ" lines={outcome.reject} />
        </div>
      ) : <p className="ks-tone-quiet">{pending ? `${offer.absorbedName} odgovara, ${offer.hostName} može povući ponudu.` : (offer.resultNote ?? 'Predmet je završen.')}</p>}
      {actions.accept || actions.withdraw || detailHref ? (
        <div className="ks-actions">
          {detailHref ? <GameButton size="small" to={detailHref}>Otvori dosije ujedinjenja</GameButton> : null}
          {actions.accept ? <GameButton variant={isFirst ? 'primary' : 'secondary'} disabled={busy} onClick={accept}>Prihvati ujedinjenje</GameButton> : null}
          {actions.reject ? <GameButton disabled={busy} onClick={() => onAnswer(offer, 'reject')}>Odbij</GameButton> : null}
          {actions.withdraw ? <GameButton disabled={busy} onClick={() => onAnswer(offer, 'withdraw')}>Povuci</GameButton> : null}
        </div>
      ) : null}
    </section>
  );
}

export default DossierUnification;
