import UnArmiesPanel from './UnArmiesPanel';
import UnImfLoansPanel from './UnImfLoansPanel';
import UnTreasuryPanel from './UnTreasuryPanel';

function UnTreasuryTab({ simulationId, unOrganization, armies, isBusy, actions }) {
  const unArmies = (armies ?? []).filter((army) => Number(army.stateId) === Number(unOrganization.armyStateId));

  return (
    <div className="un-tab-panel">
      <UnTreasuryPanel unOrganization={unOrganization} isBusy={isBusy} onCreateTransfer={actions.createTransfer} />

      <UnImfLoansPanel unOrganization={unOrganization} isBusy={isBusy} onCreateImfLoan={actions.createImfLoan} />

      <UnArmiesPanel
        simulationId={simulationId}
        unArmies={unArmies}
        treasuryBudget={unOrganization.treasuryBudget}
        isBusy={isBusy}
        onCreateArmy={actions.createArmy}
      />
    </div>
  );
}

export default UnTreasuryTab;
