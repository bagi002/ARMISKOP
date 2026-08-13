import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import { formatRoundedCurrency, formatRoundedNumber } from '../utils/displayNumber';
import { resolveArmyGroupDisplayName } from '../utils/armyGroupNameUi';
import { holdingDistributionTemplateOptions } from '../utils/armyHoldingDistributionUi';

function ArmyPurchaseDetailsPreview({
  selectedMarketWeapon,
  selectedStateName,
  availableBudget,
  totalPurchaseCost,
  remainingBudget,
  hasEnoughBudget,
  selectedGroup,
  holdingDistribution
}) {
  if (!selectedMarketWeapon) {
    return <span>Izaberi stavku sa marketa da vidis parametre kupovine.</span>;
  }

  return (
    <>
      <strong>{selectedMarketWeapon.name}</strong>
      <span>
        ATK {formatRoundedNumber(selectedMarketWeapon.attack)} | DEF {formatRoundedNumber(selectedMarketWeapon.defense)} | HELTH{' '}
        {formatRoundedNumber(selectedMarketWeapon.health)} | CENA {formatRoundedCurrency(selectedMarketWeapon.price)}
      </span>
      <span>Godina kupovine se postavlja automatski prema simulaciji. Izvor je uvek vojni market.</span>
      <div className="army-purchase-budget-card">
        <p className="army-budget-owner">
          Budzet kupovine: <strong>{selectedStateName}</strong>
        </p>
        <div className="army-budget-metrics">
          <p>
            Raspolozivo: <strong>{formatRoundedCurrency(availableBudget)}</strong>
          </p>
          <p>
            Ukupna cena kupovine: <strong>{formatRoundedCurrency(totalPurchaseCost)}</strong>
          </p>
        </div>
        <p className={hasEnoughBudget ? 'army-budget-remaining ok' : 'army-budget-remaining low'}>
          Preostalo nakon kupovine: <strong>{formatRoundedCurrency(remainingBudget)}</strong>
        </p>
      </div>

      {selectedGroup ? (
        <div className="army-target-group-card">
          <p>
            Ciljna grupa: <strong>{resolveArmyGroupDisplayName(selectedGroup)}</strong>{' '}
            ({selectedGroup.type === 'holding' ? 'Holding' : 'Jedinica'})
          </p>
          {selectedGroup.type === 'holding' ? (
            <ArmyHoldingDistributionPreview
              unitGroups={holdingDistribution.unitGroups}
              distributionPlan={holdingDistribution.plan}
              editable
              onQuantityChange={holdingDistribution.onQuantityChange}
              onResetEvenDistribution={holdingDistribution.onResetEvenDistribution}
              distributionTemplates={holdingDistributionTemplateOptions}
              onApplyDistributionTemplate={holdingDistribution.onApplyDistributionTemplate}
              existingCategoryLabel={selectedMarketWeapon.categoryLabel ?? selectedMarketWeapon.category}
              showUnitPoints
              totalAssignedQuantity={holdingDistribution.totalAssignedQuantity}
              totalQuantity={holdingDistribution.totalQuantity}
              introMessage={`Kupovina za holding podrazumevano ide ravnomerno kroz ${holdingDistribution.unitGroups.length} jedinica. Izaberi sablon ili rucno izmeni kolicine:`}
              emptyMessage="Izabrani holding nema nijednu jedinicu u podstablu. Kreiraj jedinice ili izaberi drugu ciljnu grupu."
            />
          ) : null}
        </div>
      ) : null}
    </>
  );
}

export default ArmyPurchaseDetailsPreview;
