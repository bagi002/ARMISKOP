import { useId } from 'react';
import UnArmiesPanel from './UnArmiesPanel';
import UnImfLoansPanel from './UnImfLoansPanel';
import UnTreasuryPanel from './UnTreasuryPanel';
import UnTreasurySummary from './UnTreasurySummary';
import UnWorkspaceHead from './UnWorkspaceHead';
import UnWorkspaceNav from './UnWorkspaceNav';
import { GameTabPanels } from './ui';

// Trezor (REQ-SW-208): stalni finansijski sazetak + jedna izabrana celina; skrivene celine cuvaju nacrt forme.
function UnTreasuryTab({ simulationId, unOrganization, armies, states = [], isBusy, actions, activeSection, onSectionChange }) {
  const groupId = useId();
  const unArmies = (armies ?? []).filter((army) => Number(army.stateId) === Number(unOrganization.armyStateId));
  const openLoanCount = (unOrganization.imfLoans ?? []).filter((loan) => loan.status === 'active' || loan.status === 'proposed').length;
  const navigationItems = [
    { key: 'inflows', label: 'Prilivi', hint: 'Transferi, takse i kazne', count: (unOrganization.recentBudgetTransfers ?? []).length },
    { key: 'loans', label: 'MMF krediti', hint: 'Predlozi, odobreni krediti i otplate', count: openLoanCount },
    { key: 'armies', label: 'UN vojske', hint: 'Vojne strukture finansirane iz trezora', count: unArmies.length }
  ];

  const panels = {
    inflows: (
      <UnTreasuryPanel unOrganization={unOrganization} isBusy={isBusy} onCreateTransfer={actions.createTransfer} />
    ),
    loans: (
      <UnImfLoansPanel unOrganization={unOrganization} states={states.filter((state) => !state.isUnEntity)} isBusy={isBusy}
        onCreateImfLoan={actions.createImfLoan} onWithdrawImfLoan={actions.withdrawImfLoan} />
    ),
    armies: (
      <UnArmiesPanel simulationId={simulationId} unArmies={unArmies} treasuryBudget={unOrganization.treasuryBudget}
        peacekeeping={unOrganization.peacekeeping}
        isBusy={isBusy} onCreateArmy={actions.createArmy} />
    ),
  };

  return (
    <div className="un-tab-panel un-workspace">
      <UnWorkspaceHead
        eyebrow="Trezor"
        title="Finansije organizacije"
        description="Prilivi od transfera, taksi i kazni, MMF krediti i UN vojske."
      >
        <UnWorkspaceNav label="Radne cjeline trezora" items={navigationItems} activeItem={activeSection} groupId={groupId} onSelect={onSectionChange} />
      </UnWorkspaceHead>
      <UnTreasurySummary unOrganization={unOrganization} />

      <GameTabPanels tabs={navigationItems} groupId={groupId} activeKey={activeSection}
        className="un-workspace-panel" renderPanel={(key) => panels[key]} />
    </div>
  );
}

export default UnTreasuryTab;
