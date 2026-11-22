import { UNIFICATION_MIN_RELATION, UNIFICATION_OFFER_TURNS } from '../../../../shared/diplomacy/index.js';
import { GameButton } from '../ui';

// "Ponudi ujedinjenje" (REQ-SW-643).
function UnificationOfferForm({ hostName, targetName, busy, onSubmit, onCancel }) {
  return (
    <form className="diplomacy-form" onSubmit={(event) => {
      event.preventDefault();
      onSubmit();
    }}>
      <p>
        <strong>{targetName}</strong> bi se trajno spojila u drzavu <strong>{hostName}</strong>, koja je domacin.
      </p>
      <p className="ui-muted">
        Prelaze teritorija, gradovi, vojske, novac, dugovi i ugovori. Stanovnici i sheme rodjenih ostaju isti.
        Ovo nije konfederacija ni savez i ne moze se opozvati.
      </p>
      <p className="ui-muted">
        Uslovi se provjeravaju i pri prihvatanju: ista titularna nacionalnost, odnos najmanje +{UNIFICATION_MIN_RELATION},
        bez medjusobnog rata, a drzava koja se pripaja ne smije biti u ratu. Clanica konfederacije mora prvo
        steci nezavisnost pa tek onda ujedinjenje. Ponuda vazi {UNIFICATION_OFFER_TURNS} poteza.
      </p>
      <div className="diplomacy-form-actions">
        <GameButton type="submit" variant="primary" disabled={busy}>Posalji ponudu</GameButton>
        <GameButton onClick={onCancel}>Odustani</GameButton>
      </div>
    </form>
  );
}

export default UnificationOfferForm;
