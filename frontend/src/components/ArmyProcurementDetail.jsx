import { isOpenContract, summarizeContract } from '../utils/armyProcurementUi';
import { CONTRACT_STATUS_LABELS, formatMoney, formatTurn } from '../utils/procurementUi';
import ArmyContractAllocation from './ArmyContractAllocation';
import ContractActions from './procurement/ContractActions';
import ContractMoneyFacts from './procurement/ContractMoneyFacts';
import ProcurementDetailHead from './procurement/ProcurementDetailHead';
import { statusTone } from '../utils/procurementTone';
import ContractScheduleTables from './procurement/ContractScheduleTables';
import { GameButton, GamePanel } from './ui';

// Detalj otvorenog ugovora vojske: novac, serije, rate i akcije korekcije (REQ-SW-180);
// ugovor bez jedinice nudi raspored u jedinice (REQ-SW-205).
function ArmyProcurementDetail({ contract, timeline, groupName, actions, allocation, onClose = null, desk = false }) {
  const isOpen = isOpenContract(contract);
  const needsAllocation = isOpen && contract.allocationPending;

  const title = `Ugovor #${contract.id} · ${contract.productName}`;
  const summary = summarizeContract(contract, Number(timeline?.turn ?? 0));
  const meta = [contract.companyName, `Potpisan ${formatTurn(contract.signedTurn, timeline)}`, contract.terms?.label,
    groupName ? `prima ${groupName}` : null].filter(Boolean).join(' · ');
  const facts = [
    { key: 'delivery', label: 'Sljedeća isporuka', value: summary.nextBatch ? formatTurn(summary.nextBatch.dueTurn, timeline) : '—' },
    { key: 'payment', label: 'Sljedeća rata', value: summary.nextInstallment
      ? `${formatTurn(summary.nextInstallment.dueTurn, timeline)} · ${formatMoney(summary.nextInstallment.amount)}` : '—' }
  ];
  const contractActions = isOpen ? (
    <ContractActions contract={contract} isBusy={actions.isBusy} onPrepay={actions.prepay} onAnnex={actions.annex} onCancel={actions.cancel} />
  ) : null;

  return (
    <GamePanel className="army-procurement-detail" accent={desk ? undefined : 'gold'} title={desk ? undefined : title}>
      <div className="army-procurement-detail-body">
        {desk ? <ProcurementDetailHead as="h2" title={title} meta={meta} facts={facts}
          actions={onClose ? <GameButton size="small" variant="ghost" onClick={onClose}>Zatvori</GameButton> : null}
          status={{ label: CONTRACT_STATUS_LABELS[contract.status] ?? contract.status, tone: statusTone(contract.status) }} />
          : <p className="ui-muted">{meta}</p>}
        {desk ? contractActions : null}
        {needsAllocation && allocation ? (
          <ArmyContractAllocation simulationId={allocation.simulationId} contract={contract} groups={allocation.groups} onDone={allocation.onDone} />
        ) : null}
        <ContractMoneyFacts contract={contract} />
        <ContractScheduleTables contract={contract} timeline={timeline} />
        {desk ? null : contractActions}
      </div>
    </GamePanel>
  );
}

export default ArmyProcurementDetail;
