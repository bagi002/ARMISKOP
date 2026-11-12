import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import { holdingDistributionTemplateOptions } from '../utils/armyHoldingDistributionUi';
import { categoryLabel } from '../utils/procurementUi';

// Raspodela kolicine po jedinicama izabranog holdinga (REQ-SW-205: koristi se posle potpisa ugovora;
// REQ-SW-480: podrazumijevano po slobodnom mjestu u formacijskim tablicama, visak u Rezervu).
function ArmyPurchaseDistribution({ group, distribution, quantity, category }) {
  if (group?.type !== 'holding') return null;
  const overflow = distribution.overflowQuantity ?? 0;
  return (
    <details className="army-purchase-disclosure" open>
      <summary>Raspodela po jedinicama <span>{distribution.totalAssignedQuantity} / {quantity} kom.</span></summary>
      <ArmyHoldingDistributionPreview unitGroups={distribution.unitGroups} distributionPlan={distribution.distributionPlan}
        editable onQuantityChange={distribution.updateUnitQuantity} onResetEvenDistribution={distribution.resetEvenDistribution}
        distributionTemplates={holdingDistributionTemplateOptions} onApplyDistributionTemplate={distribution.applyDistributionTemplate}
        existingCategoryLabel={categoryLabel(category)} showUnitPoints showUnitRoom
        totalAssignedQuantity={distribution.totalAssignedQuantity + overflow} totalQuantity={quantity}
        introMessage={distribution.isAutomatic
          ? 'Po slobodnom mjestu u formacijskim tablicama; tacna raspodjela racuna se pri isporuci. Rucna izmjena vazi kako je upisana.'
          : 'Rucna raspodjela. Jedinica bez mjesta pri isporuci salje visak u Rezervu.'}
        emptyMessage="Holding nema jedinice. Izaberi drugo odrediste ili dodaj jedinice." />
      {overflow > 0 ? (
        <p className="form-message warning">
          Jedinice ispod ovog cvora nemaju mjesta za {overflow.toLocaleString('sr-RS')} kom ({categoryLabel(category)}); to ide u Rezervu.
        </p>
      ) : null}
    </details>
  );
}

export default ArmyPurchaseDistribution;
