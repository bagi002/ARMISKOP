import { summarizeContract, isOpenContract } from '../utils/armyProcurementUi';
import { CONTRACT_STATUS_LABELS, categoryLabel, formatInteger, formatMoney, formatTurn } from '../utils/procurementUi';
import { GameButton } from './ui';

function actionLabel(contract, isExpanded) {
  if (isExpanded) return 'Zatvori';
  if (isOpenContract(contract) && contract.allocationPending) return 'Rasporedi u jedinice';
  return isOpenContract(contract) ? 'Upravljaj' : 'Detalji';
}

// Kolone DataTable-a "Nabavke vojske": svaki red je ugovor, a otvaranje ide kroz dugme ili klik na red (REQ-SW-180, REQ-SW-205, REQ-SW-634).
export function buildArmyProcurementColumns({ timeline, expandedId, onToggle }) {
  const turn = Number(timeline?.turn ?? 0);
  const summaryOf = (contract) => summarizeContract(contract, turn);
  return [
    { key: 'id', label: 'Ugovor', render: (contract) => `#${contract.id}` },
    { key: 'productName', label: 'Proizvod' },
    { key: 'category', label: 'Tip', render: (contract) => categoryLabel(contract.category) },
    { key: 'companyName', label: 'Kompanija' },
    {
      key: 'remaining', label: 'Preostalo',
      render: (contract) => (isOpenContract(contract)
        ? `${formatInteger(summaryOf(contract).remainingUnits)} od ${formatInteger(contract.quantity)} kom`
        : `${formatInteger(contract.quantity)} kom`)
    },
    {
      key: 'nextBatch', label: 'Sledeca isporuka',
      render: (contract) => { const batch = summaryOf(contract).nextBatch; return batch ? formatTurn(batch.dueTurn, timeline) : '-'; }
    },
    {
      key: 'nextInstallment', label: 'Sledeca rata',
      render: (contract) => {
        const summary = summaryOf(contract);
        return (
          <>
            {summary.nextInstallment ? `${formatTurn(summary.nextInstallment.dueTurn, timeline)}: ${formatMoney(summary.nextInstallment.amount)}` : '-'}
            {summary.overdue > 0 ? <span className="procurement-negative"> · dospelo {formatMoney(summary.overdue)}</span> : null}
          </>
        );
      }
    },
    {
      key: 'status', label: 'Status',
      render: (contract) => (
        <>
          <span className={`procurement-status status-${contract.status}`}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</span>
          {isOpenContract(contract) && contract.allocationPending ? <span className="procurement-status status-allocation">Ceka raspored</span> : null}
        </>
      )
    },
    {
      key: 'actions', label: '',
      render: (contract) => (
        <GameButton variant="ghost" aria-expanded={expandedId === contract.id} onClick={(event) => { event.stopPropagation(); onToggle(contract.id); }}>
          {actionLabel(contract, expandedId === contract.id)}
        </GameButton>
      )
    }
  ];
}
