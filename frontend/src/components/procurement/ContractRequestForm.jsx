import { useState } from 'react';
import { createEmptyTerms, toDesiredTerms, toTargetPayload } from '../../utils/contractTermsUi';
import { formatLeadTime, formatMoney } from '../../utils/procurementUi';
import ArmyTargetFields from './ArmyTargetFields';
import ContractTermsFields from './ContractTermsFields';

// Zahtev za ponudu ugovora sa marketa: vojska i jedinica kupca, kolicina i zeljeni uslovi (REQ-SW-161).
function ContractRequestForm({ simulationId, offer, buyerStateId, armies, timeline, isBusy, onSubmit }) {
  const [target, setTarget] = useState({ armyId: '' });
  const [terms, setTerms] = useState(() => createEmptyTerms(1));

  const quantity = Number(terms.quantity);
  const canSubmit = Boolean(target.armyId) && Number.isInteger(quantity) && quantity > 0;

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      productId: offer.id, quantity, stateId: Number(buyerStateId), ...toTargetPayload(target), desired: toDesiredTerms(terms)
    });
  };

  return (
    <form className="simulation-form" onSubmit={handleSubmit}>
      <p className="muted-text">
        {[
          offer.companyName,
          offer.freeStock > 0 ? `sa stanja ${formatMoney(offer.stockPrice)} (${offer.freeStock} kom)` : 'nema robe na stanju',
          offer.canProduce ? `iz proizvodnje ${formatMoney(offer.price)}` : 'bez nove proizvodnje',
          `rok ${formatLeadTime(offer)}`
        ].join(' · ')}. Konacnu cenu i dinamiku odredjuje ponuda kompanije.
      </p>
      <ArmyTargetFields simulationId={simulationId} armies={armies} stateId={buyerStateId} value={target} onChange={setTarget} />
      <ContractTermsFields terms={terms} onChange={setTerms} timeline={timeline} showQuantity />
      <div className="form-actions">
        <button type="submit" className="button primary" disabled={isBusy || !canSubmit}>
          {isBusy ? 'Kompanija razmatra...' : 'Zatrazi ponudu ugovora'}
        </button>
      </div>
    </form>
  );
}

export default ContractRequestForm;
