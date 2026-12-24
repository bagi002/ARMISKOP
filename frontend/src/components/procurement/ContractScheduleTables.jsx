import { BATCH_STATUS_LABELS, INSTALLMENT_STATUS_LABELS, formatInteger, formatMoney, formatTurn } from '../../utils/procurementUi';
import { DataTable } from '../ui';

function batchColumns(timeline) {
  return [
    { key: 'seq', label: 'Serija', render: (batch) => `${batch.seq}${batch.fromStock ? ' (stanje)' : ''}` },
    { key: 'dueTurn', label: 'Rok', render: (batch) => formatTurn(batch.dueTurn, timeline) },
    { key: 'quantity', label: 'Kom', align: 'right', render: (batch) => formatInteger(batch.quantity) },
    { key: 'readyQuantity', label: 'Spremno', align: 'right', render: (batch) => formatInteger(batch.readyQuantity) },
    {
      key: 'status', label: 'Status',
      render: (batch) => `${BATCH_STATUS_LABELS[batch.status] ?? batch.status}${batch.deliveredTurn ? ` ${formatTurn(batch.deliveredTurn, timeline)}` : ''}`
    },
    { key: 'lateTurns', label: 'Kasni', align: 'right', render: (batch) => (batch.lateTurns > 0 ? `${batch.lateTurns} pot.` : '-') },
    { key: 'penaltyPaid', label: 'Penal', align: 'right', render: (batch) => (batch.penaltyPaid > 0 ? formatMoney(batch.penaltyPaid) : '-') }
  ];
}

function installmentColumns(timeline) {
  return [
    { key: 'seq', label: 'Rata' },
    { key: 'dueTurn', label: 'Dospijeva', render: (item) => formatTurn(item.dueTurn, timeline) },
    { key: 'amount', label: 'Iznos', align: 'right', render: (item) => formatMoney(item.amount) },
    {
      key: 'status', label: 'Status',
      render: (item) => `${INSTALLMENT_STATUS_LABELS[item.status] ?? item.status}${item.paidTurn ? ` ${formatTurn(item.paidTurn, timeline)}` : ''}`
    }
  ];
}

// Serije isporuke i rate ugovora (REQ-SW-163, REQ-SW-164).
function ContractScheduleTables({ contract, timeline }) {
  return (
    <div className="procurement-schedule-grid">
      <DataTable label="Serije isporuke" columns={batchColumns(timeline)} rows={contract.batches} emptyTitle="Nema serija isporuke" />
      <DataTable label="Rate ugovora" columns={installmentColumns(timeline)} rows={contract.installments}
        emptyTitle="Plaćeno u cjelosti pri potpisu" />
    </div>
  );
}

export default ContractScheduleTables;
