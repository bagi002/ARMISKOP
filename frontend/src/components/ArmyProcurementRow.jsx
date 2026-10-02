import { summarizeContract, isOpenContract } from '../utils/armyProcurementUi';
import { CONTRACT_STATUS_LABELS, categoryLabel, formatInteger, formatMoney, formatTurn } from '../utils/procurementUi';
import ArmyContractAllocation from './ArmyContractAllocation';
import ContractActions from './procurement/ContractActions';
import ContractMoneyFacts from './procurement/ContractMoneyFacts';
import ContractScheduleTables from './procurement/ContractScheduleTables';

const COLUMN_COUNT = 9;

// Red ugovora vojske; otvoren red prikazuje novac, serije, rate i akcije korekcije (REQ-SW-180),
// a ugovor bez jedinice nudi raspored u jedinice (REQ-SW-205).
function ArmyProcurementRow({ contract, timeline, groupName, isExpanded, onToggle, actions, allocation }) {
  const summary = summarizeContract(contract, Number(timeline?.turn ?? 0));
  const isOpen = isOpenContract(contract);
  const needsAllocation = isOpen && contract.allocationPending;

  return (
    <>
      <tr className={`army-procurement-row${isExpanded ? ' is-expanded' : ''}${summary.overdue > 0 ? ' has-overdue' : ''}`} onClick={onToggle}>
        <td>#{contract.id}</td>
        <td>{contract.productName}</td>
        <td>{categoryLabel(contract.category)}</td>
        <td>{contract.companyName}</td>
        <td>{isOpen ? `${formatInteger(summary.remainingUnits)} od ${formatInteger(contract.quantity)} kom` : `${formatInteger(contract.quantity)} kom`}</td>
        <td>{summary.nextBatch ? formatTurn(summary.nextBatch.dueTurn, timeline) : '-'}</td>
        <td>
          {summary.nextInstallment ? `${formatTurn(summary.nextInstallment.dueTurn, timeline)}: ${formatMoney(summary.nextInstallment.amount)}` : '-'}
          {summary.overdue > 0 ? <span className="procurement-negative"> · dospelo {formatMoney(summary.overdue)}</span> : null}
        </td>
        <td>
          <span className={`procurement-status status-${contract.status}`}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</span>
          {needsAllocation ? <span className="procurement-status status-allocation">Ceka raspored</span> : null}
        </td>
        <td>
          <button type="button" className="button ghost" aria-expanded={isExpanded}
            onClick={(event) => { event.stopPropagation(); onToggle(); }}>
            {isExpanded ? 'Zatvori' : needsAllocation ? 'Rasporedi u jedinice' : isOpen ? 'Upravljaj' : 'Detalji'}
          </button>
        </td>
      </tr>
      {isExpanded ? (
        <tr className="army-procurement-detail">
          <td colSpan={COLUMN_COUNT}>
            <div className="army-procurement-detail-body">
              <p className="muted-text">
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
          </td>
        </tr>
      ) : null}
    </>
  );
}

export default ArmyProcurementRow;
