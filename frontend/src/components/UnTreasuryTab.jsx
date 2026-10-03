import UnArmiesPanel from './UnArmiesPanel';
import UnImfLoansPanel from './UnImfLoansPanel';
import UnTreasuryPanel from './UnTreasuryPanel';
import UnTreasurySummary from './UnTreasurySummary';
import UnWorkspaceHead from './UnWorkspaceHead';
import UnWorkspaceNav from './UnWorkspaceNav';

// Trezor (REQ-SW-208): stalni finansijski sazetak + jedna izabrana celina; skrivene celine cuvaju nacrt forme.
function UnTreasuryTab({ simulationId, unOrganization, armies, isBusy, actions, activeSection, onSectionChange }) {
  const unArmies = (armies ?? []).filter((army) => Number(army.stateId) === Number(unOrganization.armyStateId));
  const activeLoanCount = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active').length;
  const navigationItems = [
    { key: 'inflows', label: 'Prilivi', hint: 'Transferi, takse i kazne', count: (unOrganization.recentBudgetTransfers ?? []).length },
    { key: 'loans', label: 'MMF krediti', hint: 'Odobravanje i pracenje otplate', count: activeLoanCount },
    { key: 'armies', label: 'UN vojske', hint: 'Vojne strukture finansirane iz trezora', count: unArmies.length }
  ];

  return (
    <div className="un-tab-panel un-workspace">
      <UnWorkspaceHead
        eyebrow="Trezor"
        title="Finansije organizacije"
        description="Prilivi od transfera, taksi i kazni, MMF krediti clanicama i UN vojske."
      >
        <UnWorkspaceNav label="Radne celine trezora" items={navigationItems} activeItem={activeSection} onSelect={onSectionChange} />
      </UnWorkspaceHead>
      <UnTreasurySummary unOrganization={unOrganization} />

      <div className="un-workspace-panel" role="region" aria-live="polite">
        <div className="un-workspace-view" hidden={activeSection !== 'inflows'}>
          <UnTreasuryPanel unOrganization={unOrganization} isBusy={isBusy} onCreateTransfer={actions.createTransfer} />
        </div>
        <div className="un-workspace-view" hidden={activeSection !== 'loans'}>
          <UnImfLoansPanel unOrganization={unOrganization} isBusy={isBusy} onCreateImfLoan={actions.createImfLoan} />
        </div>
        <div className="un-workspace-view" hidden={activeSection !== 'armies'}>
          <UnArmiesPanel simulationId={simulationId} unArmies={unArmies} treasuryBudget={unOrganization.treasuryBudget}
            isBusy={isBusy} onCreateArmy={actions.createArmy} />
        </div>
      </div>
    </div>
  );
}

export default UnTreasuryTab;
