import { formatRoundedCurrency } from '../utils/displayNumber';

function ArmyPurchaseDetailsPreview({ purchase }) {
  return (
    <div className="army-purchase-cost">
      <div><span>Procjena ukupne cijene</span><strong>{formatRoundedCurrency(purchase.totalPurchaseCost)}</strong></div>
      <dl>
        <div><dt>{purchase.budgetOwner.budgetLabel ?? 'Budžet'} · {purchase.budgetOwner.name}</dt><dd>{formatRoundedCurrency(purchase.availableBudget)}</dd></div>
        <div><dt>Preostalo okvirno</dt><dd className={!purchase.hasEnoughBudget ? 'procurement-negative' : ''}>{formatRoundedCurrency(purchase.remainingBudget)}</dd></div>
      </dl>
      <p>Konačnu cijenu i rate dobijaš u ponudi kompanije.</p>
    </div>
  );
}

export default ArmyPurchaseDetailsPreview;
