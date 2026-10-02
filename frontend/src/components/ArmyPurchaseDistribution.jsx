import ArmyHoldingDistributionPreview from './ArmyHoldingDistributionPreview';
import { holdingDistributionTemplateOptions } from '../utils/armyHoldingDistributionUi';
import { categoryLabel } from '../utils/procurementUi';

// Raspodela kolicine po jedinicama izabranog holdinga (REQ-SW-205: koristi se posle potpisa ugovora).
function ArmyPurchaseDistribution({ group, distribution, quantity, category }) {
  if (group?.type !== 'holding') return null;
  return (
    <details className="army-purchase-disclosure" open>
      <summary>Raspodela po jedinicama <span>{distribution.totalAssignedQuantity} / {quantity} kom.</span></summary>
      <ArmyHoldingDistributionPreview unitGroups={distribution.unitGroups} distributionPlan={distribution.distributionPlan}
        editable onQuantityChange={distribution.updateUnitQuantity} onResetEvenDistribution={distribution.resetEvenDistribution}
        distributionTemplates={holdingDistributionTemplateOptions} onApplyDistributionTemplate={distribution.applyDistributionTemplate}
        existingCategoryLabel={categoryLabel(category)} showUnitPoints
        totalAssignedQuantity={distribution.totalAssignedQuantity} totalQuantity={quantity}
        introMessage="Podrazumevano ravnomerno. Po potrebi izaberi sablon ili promijeni raspodelu."
        emptyMessage="Holding nema jedinice. Izaberi drugo odrediste ili dodaj jedinice." />
    </details>
  );
}

export default ArmyPurchaseDistribution;
