import { isOpenContract, summarizeContract } from '../../../utils/armyProcurementUi';
import { CONTRACT_STATUS_LABELS, categoryLabel, formatInteger, formatMoney, formatTurnDate, formatTurnDistance } from '../../../utils/procurementUi';

const STATUS_CLASS = Object.freeze({ active: 'ks-tone-good', paused_payment: 'ks-tone-bad', paused_delivery: 'ks-tone-warn' });

function When({ turn, timeline, lead = null }) {
  if (turn === null || turn === undefined) return <span className="ks-tone-quiet">nema</span>;
  return <>{lead ?? formatTurnDistance(turn, timeline)}<small>{lead ? `${formatTurnDistance(turn, timeline)}, ${formatTurnDate(turn, timeline)}` : formatTurnDate(turn, timeline)}</small></>;
}

// Kolone spiska ugovora u dosijeu (REQ-SW-1372): proizvod sa porijeklom, količina, sljedeća isporuka, sljedeća rata i stanje.
function buildContractColumns(timeline) {
  const turn = Number(timeline?.turn ?? 0);
  return [
    {
      key: 'productName', label: 'Ugovor', rowHeader: true,
      render: (contract) => <>{contract.productName}<small>{categoryLabel(contract.category)}, {contract.companyName}, #{contract.id}</small></>
    },
    {
      key: 'remaining', label: 'Stiže', numeric: true,
      render: (contract) => {
        if (!isOpenContract(contract)) return `${formatInteger(contract.quantity)} kom`;
        return <>{formatInteger(summarizeContract(contract, turn).remainingUnits)} kom<small>od {formatInteger(contract.quantity)}</small></>;
      }
    },
    { key: 'delivery', label: 'Isporuka', numeric: true, render: (contract) => <When turn={summarizeContract(contract, turn).nextBatch?.dueTurn} timeline={timeline} /> },
    {
      key: 'installment', label: 'Rata', numeric: true,
      render: (contract) => {
        const { nextInstallment, overdue } = summarizeContract(contract, turn);
        return (
          <>
            <When turn={nextInstallment?.dueTurn} timeline={timeline} lead={nextInstallment ? formatMoney(nextInstallment.amount) : null} />
            {overdue > 0 ? <small className="ks-tone-bad">dospjelo {formatMoney(overdue)}</small> : null}
          </>
        );
      }
    },
    {
      key: 'status', label: 'Stanje',
      render: (contract) => (
        <>
          <span className={STATUS_CLASS[contract.status] ?? 'ks-tone-quiet'}>{CONTRACT_STATUS_LABELS[contract.status] ?? contract.status}</span>
          {isOpenContract(contract) && contract.allocationPending ? <small className="ks-tone-warn">čeka raspored</small> : null}
        </>
      )
    }
  ];
}

export { buildContractColumns };
