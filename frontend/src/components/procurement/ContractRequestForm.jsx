import { useState } from 'react';
import { createEmptyTerms, toDesiredTerms, toTargetPayload } from '../../utils/contractTermsUi';
import { summarizeRequestTerms } from '../../utils/negotiationChangeUi';
import { formatLeadTime, formatMoney } from '../../utils/procurementUi';
import { GameButton } from '../ui';
import ArmyTargetFields from './ArmyTargetFields';
import ContractTermsFields from './ContractTermsFields';

// Zahtev za ponudu ugovora sa marketa: vojska kupca, kolicina i zeljeni uslovi (REQ-SW-161).
function ContractRequestForm({ simulationId, offer, buyerStateId, armies, timeline, isBusy, onSubmit }) {
  const [target, setTarget] = useState({ armyId: '' });
  const [terms, setTerms] = useState(() => createEmptyTerms(1));

  const quantity = Number(terms.quantity);
  const canSubmit = Boolean(target.armyId) && Number.isInteger(quantity) && quantity > 0;
  const armyName = armies.find((army) => String(army.id) === String(target.armyId))?.name;
  const summary = summarizeRequestTerms(terms, armyName, timeline);

  const handleSubmit = (event) => {
    event.preventDefault();
    onSubmit({
      productId: offer.id, quantity, stateId: Number(buyerStateId), ...toTargetPayload(target), desired: toDesiredTerms(terms)
    });
  };

  return (
    <form className="procurement-form" onSubmit={handleSubmit}>
      <p className="ui-muted">
        {[
          offer.companyName,
          offer.freeStock > 0 ? `sa stanja ${formatMoney(offer.stockPrice)} (${offer.freeStock} kom)` : 'nema robe na stanju',
          offer.canProduce ? `iz proizvodnje ${formatMoney(offer.price)}` : 'bez nove proizvodnje',
          `rok ${formatLeadTime(offer)}`
        ].join(' · ')}. Konacnu cenu i dinamiku odredjuje ponuda kompanije.
      </p>
      <ArmyTargetFields simulationId={simulationId} armies={armies} stateId={buyerStateId} value={target} onChange={setTarget} />
      <ContractTermsFields terms={terms} onChange={setTerms} timeline={timeline} showQuantity />
      <section className="procurement-change-summary" aria-label="Sta se salje kompaniji">
        <h4>Sta saljes kompaniji</h4>
        <dl className="procurement-variant-facts">
          {summary.map((row) => <div key={row.key}><dt>{row.label}</dt><dd>{row.value}</dd></div>)}
        </dl>
        <p className="ui-muted">Uslovi koje ne zadas bira kompanija; ponudu mozes prihvatiti, pregovarati ili odustati.</p>
      </section>
      <div className="co-actions">
        <GameButton variant="primary" type="submit" disabled={isBusy || !canSubmit}>
          {isBusy ? 'Kompanija razmatra...' : 'Zatrazi ponudu ugovora'}
        </GameButton>
      </div>
    </form>
  );
}

export default ContractRequestForm;
