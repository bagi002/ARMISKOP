import { useState } from 'react';
import { answerDiplomacyOffer, answerUnificationOffer } from '../../api/simulationDiplomacyApi';
import { mailOfferHref } from '../../utils/diplomacyNavigationUi';
import { GameButton, GameModal } from '../ui';

// Dosije dolazne ponude na Sredistu (REQ-SW-661): prihvati / odbij bez odlaska na Diplomatiju.
function OfferDossier({ simulationId, item, position, total, onResolved, onClose }) {
  const [busy, setBusy] = useState(''); // 'accept' | 'reject' dok se odgovor salje
  const [error, setError] = useState('');

  const run = async (answer) => {
    setBusy(answer);
    setError('');
    try {
      if (item.type === 'unification') await answerUnificationOffer(simulationId, item.unificationId, answer);
      else await answerDiplomacyOffer(simulationId, item.offerId, answer);
      onResolved(item.id);
    } catch (actionError) {
      setError(actionError.message);
    } finally {
      setBusy('');
    }
  };

  return (
    <GameModal
      isOpen
      eyebrow={`Pošta · ${item.toName}${total > 1 ? ` · ${position}/${total}` : ''}`}
      title={item.title}
      onClose={busy ? undefined : onClose}
      footer={(
        <div className="hq-offer-actions">
          {busy ? null : <GameButton variant="ghost" to={mailOfferHref(simulationId, item)} onClick={onClose}>Otvori u diplomatiji</GameButton>}
          <GameButton variant="primary" disabled={busy === 'reject'} busy={busy === 'accept'} busyLabel="Šaljem…" onClick={() => run('accept')}>Prihvati</GameButton>
          <GameButton disabled={busy === 'accept'} busy={busy === 'reject'} busyLabel="Šaljem…" onClick={() => run('reject')}>Odbij</GameButton>
        </div>
      )}
    >
      <dl className="dispatch-dossier-meta">
        <div><dt>Od</dt><dd>{item.fromName}</dd></div>
        <div><dt>Za</dt><dd>{item.toName}</dd></div>
        <div><dt>Rok</dt><dd>potez {item.deadlineTurn}</dd></div>
      </dl>
      {item.summary ? <p className="dispatch-dossier-consequence">{item.summary}</p> : (
        <p className="dispatch-dossier-consequence">Predlog čeka tvoj odgovor.</p>
      )}
      {error ? <p className="so-note is-error" role="alert">{error}</p> : null}
    </GameModal>
  );
}

export default OfferDossier;
