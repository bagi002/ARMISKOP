import ArmyPurchaseDetailsPreview from './ArmyPurchaseDetailsPreview';

function ArmyWeaponPurchaseSummary({
  selectedMarketWeapon,
  selectedStateName,
  availableBudget,
  totalPurchaseCost,
  remainingBudget,
  hasEnoughBudget,
  selectedGroup,
  holdingDistributionDraft,
  normalizedQuantity,
  errorMessage,
  isSaving,
  canSubmit
}) {
  return (
    <>
      <div className="army-weapon-preview muted-text">
        <ArmyPurchaseDetailsPreview
          selectedMarketWeapon={selectedMarketWeapon}
          selectedStateName={selectedStateName}
          availableBudget={availableBudget}
          totalPurchaseCost={totalPurchaseCost}
          remainingBudget={remainingBudget}
          hasEnoughBudget={hasEnoughBudget}
          selectedGroup={selectedGroup}
          holdingDistribution={{
            unitGroups: holdingDistributionDraft.unitGroups,
            plan: holdingDistributionDraft.distributionPlan,
            onQuantityChange: holdingDistributionDraft.updateUnitQuantity,
            onResetEvenDistribution: holdingDistributionDraft.resetEvenDistribution,
            onApplyDistributionTemplate: holdingDistributionDraft.applyDistributionTemplate,
            totalAssignedQuantity: holdingDistributionDraft.totalAssignedQuantity,
            totalQuantity: normalizedQuantity
          }}
        />
      </div>

      {errorMessage ? <p className="form-message error">{errorMessage}</p> : null}

      <div className="form-actions">
        <button type="submit" className="button primary" disabled={isSaving || !canSubmit}>
          {isSaving ? 'Cuvanje...' : 'Kupi naoruzanje'}
        </button>
      </div>
    </>
  );
}

export default ArmyWeaponPurchaseSummary;
