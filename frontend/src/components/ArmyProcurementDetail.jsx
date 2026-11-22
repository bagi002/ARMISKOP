import { isOpenContract } from '../utils/armyProcurementUi';
import { formatTurn } from '../utils/procurementUi';
import ArmyContractAllocation from './ArmyContractAllocation';
import ContractActions from './procurement/ContractActions';
import ContractMoneyFacts from './procurement/ContractMoneyFacts';
import ContractScheduleTables from './procurement/ContractScheduleTables';
import { GamePanel } from './ui';

// Detalj otvorenog ugovora vojske: novac, serije, rate i akcije korekcije (REQ-SW-180);
// ugovor bez jedinice nudi raspored u jedinice (REQ-SW-205).
function ArmyProcurementDetail({ contract, timeline, groupName, actions, allocation }) {
  const isOpen = isOpenContract(contract);
  const needsAllocation = isOpen && contract.allocationPending;

  return (
    <GamePanel className="army-procurement-detail" accent="gold" title={`Ugovor #${contract.id} · ${contract.productName}`}>
      <div className="army-procurement-detail-body">
        <p className="ui-muted">
          Potpisan {formatTurn(contract.signedTurn, timeline)}{contract.terms?.label ? ` · ${contract.terms.label}` : ''}
          {groupName ? ` · prima ${groupName}` : ''}
        </p>
        {needsAllocation && allocation ? (
          <ArmyContractAllocation simulationId={allocation.simulationId} contract={contract} groups={allocation.groups} onDone={allocation.onDone} />
        ) : null}
        <ContractMoneyFacts contract={contract} />
        <ContractScheduleTables contract={contract} timeline={timeline} />
        {isOpen ? (
          <ContractActions contract={contract} isBusy={actions.isBusy} onPrepay={actions.prepay} onAnnex={actions.annex} onCancel={actions.cancel} />
        ) : null}
      </div>
    </GamePanel>
  );
}

export default ArmyProcurementDetail;
